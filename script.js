// Working variables
let isRunning = false, reps = 0, totalCals = 0, stage = 'up', lastTime = Date.now();
const METS = { running: 8.0, pushup: 8.0, squat: 5.0, jumping_jacks: 8.0 };

const video = document.getElementById('input_video'), canvas = document.getElementById('output_canvas'), ctx = canvas.getContext('2d');
const btn = document.getElementById('start-stop-btn');

// Function to calculate joint angle
const getAngle = (p1, p2, p3) => {
    let rad = Math.atan2(p3.y - p2.y, p3.x - p2.x) - Math.atan2(p1.y - p2.y, p1.x - p2.x);
    let angle = Math.abs(rad * 180.0 / Math.PI);
    return angle > 180 ? 360 - angle : angle;
};

function onResults(results) {
    document.getElementById('loading-sign').style.display = 'none';
    ctx.save();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(results.image, 0, 0, canvas.width, canvas.height);

    if (results.poseLandmarks && isRunning) {
        drawConnectors(ctx, results.poseLandmarks, POSE_CONNECTIONS, {color: '#38bdf8', lineWidth: 4});
        
        const lm = results.poseLandmarks;
        const type = document.getElementById('exercise-type').value;
        const weight = parseFloat(document.getElementById('weight').value) || 60;
        const height = parseFloat(document.getElementById('height').value) || 170;

        // 1. Calculate calories (based on weight and time)
        const now = Date.now();
        const durationMin = (now - lastTime) / 60000;
        lastTime = now;
        // Formula: Calories = (MET * 3.5 * weight / 200) * minutes
        totalCals += (METS[type] * 3.5 * weight / 200) * durationMin;

        // 2. Rep counting logic (for all exercises except running)
        if (type === 'pushup') {
            let angle = getAngle(lm[11], lm[13], lm[15]);
            if (angle < 90) stage = 'down';
            if (angle > 160 && stage === 'down') { stage = 'up'; reps++; }
        } else if (type === 'squat') {
            let angle = getAngle(lm[23], lm[25], lm[27]);
            if (angle < 100) stage = 'down';
            if (angle > 160 && stage === 'down') { stage = 'up'; reps++; }
        } else if (type === 'jumping_jacks') {
            let feetDist = Math.abs(lm[27].x - lm[28].x);
            let handY = (lm[15].y + lm[16].y) / 2;
            if (feetDist > 0.45 && handY < lm[0].y) stage = 'open';
            if (feetDist < 0.25 && stage === 'open') { stage = 'closed'; reps++; }
        }

        // Display results
        document.getElementById('rep-display').innerText = (type === 'running') ? "-" : reps;
        document.getElementById('cal-display').innerText = totalCals.toFixed(2);
    }
    ctx.restore();
}

const pose = new Pose({locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`});
pose.setOptions({ modelComplexity: 1, minDetectionConfidence: 0.5 });
pose.onResults(onResults);

const camera = new Camera(video, { onFrame: async () => { await pose.send({image: video}); }, width: 640, height: 480 });

btn.addEventListener('click', async () => {
    if (!isRunning) {
        reps = 0; 
        totalCals = 0; 
        lastTime = Date.now();
        try {
            await camera.start();
            btn.innerHTML = '<i class="fas fa-stop"></i> STOP EXERCISE';
            btn.classList.add('active');
            isRunning = true;
        } catch (error) {
            alert('Camera access denied. Please allow camera permission.');
            console.error(error);
        }
    } else {
        await camera.stop();
        btn.innerHTML = '<i class="fas fa-play"></i> START EXERCISE';
        btn.classList.remove('active');
        isRunning = false;
        
        // Display summary
        const exerciseName = document.getElementById('exercise-type').selectedOptions[0].text;
        alert(`Workout Complete!\n\nExercise: ${exerciseName}\nReps: ${reps}\nCalories: ${totalCals.toFixed(2)} kcal`);
    }
});