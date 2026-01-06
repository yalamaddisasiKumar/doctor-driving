
// Aliases
const Application = PIXI.Application;
const Container = PIXI.Container;
const Graphics = PIXI.Graphics;
const Engine = Matter.Engine;
const World = Matter.World;
const Bodies = Matter.Bodies;
const Body = Matter.Body;
const Vector = Matter.Vector;
const Composite = Matter.Composite;

// Global Variables
let app;
let engine;
let carBody;
let carGraphics;
let steeringAngle = 0; // The actual physics steering angle
let inputSteering = 0; // The target steering from UI (-1 to 1)
let isAccelerating = false;
let isBraking = false;

// Constants
const SCREEN_WIDTH = window.innerWidth;
const SCREEN_HEIGHT = window.innerHeight;
const CAR_WIDTH = 40;
const CAR_HEIGHT = 70; // Car is taller than wide (length)
const MAX_STEER_ANGLE = Math.PI / 4; // 45 degrees

// Setup
function init() {
    // 1. Initialize Pixi Application
    app = new Application({
        width: window.innerWidth,
        height: window.innerHeight,
        backgroundColor: 0x555555, // Asphalt color
        resizeTo: window
    });
    document.getElementById('game-container').appendChild(app.view);

    // 2. Initialize Matter Engine
    engine = Engine.create();
    engine.world.gravity.y = 0; // Top down, no gravity

    // 3. Create Environment (Track)
    createTrack();

    // 4. Create Car
    createCar();

    // 5. Setup Controls
    setupControls();

    // 6. Start Loop
    app.ticker.add((delta) => {
        gameLoop(delta);
    });

    // Force first camera snap
    if (carBody) {
        app.stage.position.x = app.screen.width / 2 - carBody.position.x;
        app.stage.position.y = app.screen.height / 2 - carBody.position.y;
    }
}

function createCar() {
    const startX = 200; // Middle of left road (400 width)
    const startY = 1000;

    // Matter.js Body
    carBody = Bodies.rectangle(startX, startY, CAR_WIDTH, CAR_HEIGHT, {
        frictionAir: 0.02, // Air resistance
        density: 0.002,     // Mass
        restitution: 0.1
    });
    World.add(engine.world, carBody);

    // Pixi.js Graphics
    const carContainer = new Container();

    // Car Body Visual
    const bodyGfx = new Graphics();
    bodyGfx.beginFill(0xFFD700); // Gold color like Dr Driving taxi? or just yellow
    bodyGfx.lineStyle(2, 0x000000);
    bodyGfx.drawRect(-CAR_WIDTH/2, -CAR_HEIGHT/2, CAR_WIDTH, CAR_HEIGHT);
    bodyGfx.endFill();

    // Roof/Window
    bodyGfx.beginFill(0x333333);
    bodyGfx.drawRect(-CAR_WIDTH/2 + 5, -CAR_HEIGHT/4, CAR_WIDTH - 10, CAR_HEIGHT/3);
    bodyGfx.endFill();

    carContainer.addChild(bodyGfx);

    // Add visual wheels (just rectangles relative to body, we animate front ones)
    const wheelWidth = 8;
    const wheelHeight = 16;
    const wheelOffsetX = CAR_WIDTH/2 + 2;
    const wheelOffsetY = CAR_HEIGHT/2 - 10;

    // Rear Wheels (Static relative to body)
    const createWheel = (x, y) => {
        const w = new Graphics();
        w.beginFill(0x111111);
        w.drawRect(-wheelWidth/2, -wheelHeight/2, wheelWidth, wheelHeight);
        w.endFill();
        w.x = x;
        w.y = y;
        return w;
    };

    carContainer.addChild(createWheel(-wheelOffsetX, wheelOffsetY)); // Rear Left
    carContainer.addChild(createWheel(wheelOffsetX, wheelOffsetY));  // Rear Right

    // Front Wheels (Dynamic rotation)
    const flWheel = createWheel(-wheelOffsetX, -wheelOffsetY);
    const frWheel = createWheel(wheelOffsetX, -wheelOffsetY);
    carContainer.addChild(flWheel);
    carContainer.addChild(frWheel);

    // Store references for animation
    carGraphics = carContainer;
    carGraphics.flWheel = flWheel;
    carGraphics.frWheel = frWheel;

    app.stage.addChild(carGraphics);
}

function createTrack() {
    const wallThickness = 100;
    const trackWidth = 3000;
    const trackHeight = 2000;
    const roadWidth = 400;

    // Outer Walls
    const outerWalls = [
        Bodies.rectangle(trackWidth / 2, -wallThickness / 2, trackWidth + 2 * wallThickness, wallThickness, { isStatic: true }), // Top
        Bodies.rectangle(trackWidth / 2, trackHeight + wallThickness / 2, trackWidth + 2 * wallThickness, wallThickness, { isStatic: true }), // Bottom
        Bodies.rectangle(-wallThickness / 2, trackHeight / 2, wallThickness, trackHeight, { isStatic: true }), // Left
        Bodies.rectangle(trackWidth + wallThickness / 2, trackHeight / 2, wallThickness, trackHeight, { isStatic: true }) // Right
    ];

    // Inner Island (to make it a loop)
    const islandWidth = trackWidth - 2 * roadWidth;
    const islandHeight = trackHeight - 2 * roadWidth;
    const island = Bodies.rectangle(trackWidth / 2, trackHeight / 2, islandWidth, islandHeight, { isStatic: true });

    World.add(engine.world, [...outerWalls, island]);

    // Visuals for walls
    const wallGraphics = new Graphics();
    wallGraphics.beginFill(0x222222); // Dark wall color

    // Draw Outer
    wallGraphics.drawRect(-wallThickness, -wallThickness, trackWidth + 2*wallThickness, wallThickness); // Top
    wallGraphics.drawRect(-wallThickness, trackHeight, trackWidth + 2*wallThickness, wallThickness); // Bottom
    wallGraphics.drawRect(-wallThickness, 0, wallThickness, trackHeight); // Left
    wallGraphics.drawRect(trackWidth, 0, wallThickness, trackHeight); // Right

    // Draw Island
    wallGraphics.drawRect((trackWidth - islandWidth)/2, (trackHeight - islandHeight)/2, islandWidth, islandHeight);

    wallGraphics.endFill();
    app.stage.addChild(wallGraphics);

    // Ground/Road markings (Visual only)
    const roadGraphics = new Graphics();
    roadGraphics.lineStyle(4, 0xFFFFFF, 0.5); // Dashed line if possible, or just solid for now
    // Draw a center line path... keeping it simple for now
    app.stage.addChildAt(roadGraphics, 0); // Behind walls
}

function gameLoop(delta) {
    // 1. Update Physics Inputs
    updateCarPhysics();

    // 2. Step Engine
    Engine.update(engine, 1000 / 60);

    // 3. Sync Rendering
    if (carBody && carGraphics) {
        carGraphics.x = carBody.position.x;
        carGraphics.y = carBody.position.y;
        carGraphics.rotation = carBody.angle;

        // Visual steering
        carGraphics.flWheel.rotation = steeringAngle;
        carGraphics.frWheel.rotation = steeringAngle;

        // --- Camera Follow ---
        updateCamera();
    }
}

function updateCamera() {
    // Center the stage on the car
    // Target position: Screen Center - Car Position
    const targetX = app.screen.width / 2 - carBody.position.x;
    const targetY = app.screen.height / 2 - carBody.position.y;

    // Lerp factor 0.05
    const lerp = 0.05;

    app.stage.position.x += (targetX - app.stage.position.x) * lerp;
    app.stage.position.y += (targetY - app.stage.position.y) * lerp;
}

function updateCarPhysics() {
    if (!carBody) return;

    // --- Input Damping ---
    // Lerp actual steering angle towards target input
    // factor 0.1 for smooth heavy feel
    const targetAngle = inputSteering * MAX_STEER_ANGLE;
    steeringAngle = steeringAngle + (targetAngle - steeringAngle) * 0.1;

    // --- Physics Model (2-Axle) ---
    // We apply lateral friction (cancel slide) and drive forces at wheels.

    const speed = Vector.magnitude(carBody.velocity);
    const forwardNormal = Vector.rotate({ x: 0, y: -1 }, carBody.angle); // Car points Up/Y- initially? No, rectangle is drawn WxH.
    // Matter.js rotation 0 is usually upright if we draw it that way.
    // In createCar: drawRect(-w/2, -h/2...) implies 0,0 is center.
    // Let's assume 0 angle = pointing UP (negative Y).

    // Wheel offsets relative to center
    const wheelOffsetY = CAR_HEIGHT / 2 - 10;

    // Front Axle
    applyAxlePhysics(wheelOffsetY * -1, steeringAngle, true); // Front
    applyAxlePhysics(wheelOffsetY, 0, false); // Rear

    // --- Acceleration / Braking ---
    // Apply force to Rear Wheels (RWD) or Front. Let's do RWD.
    if (isAccelerating) {
        // Force vector: direction of car body (since rear wheels don't steer)
        // Magnitude: 0.002 (adjust for power)
        const forceMag = 0.008;
        const force = Vector.mult(Vector.rotate({x: 0, y: -1}, carBody.angle), forceMag);
        Body.applyForce(carBody, carBody.position, force);
    }

    if (isBraking) {
        // Simple braking: oppose velocity, or reverse?
        // Usually Dr. Driving brake is just "reverse" if stopped, or "brake" if moving.
        // For simplicity: Reverse force.
        const forceMag = 0.005;
        // Direction is opposite to current velocity if moving, else backward relative to car
        // Actually, let's just apply backward force relative to car.
        const force = Vector.mult(Vector.rotate({x: 0, y: 1}, carBody.angle), forceMag);
        Body.applyForce(carBody, carBody.position, force);
    }
}

function applyAxlePhysics(yOffset, wheelAngle, isDriveWheel) {
    // 1. Calculate World Position of the axle center
    // Rotate offset by car angle
    const offsetVector = Vector.rotate({ x: 0, y: yOffset }, carBody.angle);
    const wheelPos = Vector.add(carBody.position, offsetVector);

    // 2. Calculate Velocity at this point (Linear + Angular contribution)
    const velocityAtWheel = Body.getVelocityAtPoint(carBody, wheelPos);

    // 3. Calculate "Forward" and "Right" vectors for the wheel
    // The wheel is rotated by (carBody.angle + wheelAngle) relative to World Up (0, -1)
    const totalAngle = carBody.angle + wheelAngle;
    const forwardDir = Vector.rotate({ x: 0, y: -1 }, totalAngle);
    const rightDir = Vector.rotate({ x: 1, y: 0 }, totalAngle);

    // 4. Project velocity onto Right vector to get Lateral Velocity
    const lateralVelMagnitude = Vector.dot(velocityAtWheel, rightDir);

    // 5. Apply Lateral Friction Impulse (cancel out lateral velocity)
    // We want to kill this velocity.
    // Impulse = -Mass * LateralVel.
    // But we are doing this every frame (force).
    // Let's use a "Grip Factor". 1.0 = absolute sticky (arcade), <1.0 = drift.
    // For "weighted" feel, we want high grip but not infinite.
    const grip = 0.8; // High grip
    // We need to apply a FORCE that produces this impulse over the timestep.
    // Or just apply impulse directly? Matter.js `applyForce` is usually better for continuous.

    // Calculate required change in velocity to kill lateral drift
    const lateralVel = Vector.mult(rightDir, lateralVelMagnitude);

    // Force = -lateralVel * mass * constant
    // Tuning this constant is key.
    const frictionForce = Vector.mult(lateralVel, -carBody.mass * grip);

    Body.applyForce(carBody, wheelPos, frictionForce);
}

function setupControls() {
    // --- Pedals ---
    const btnGas = document.getElementById('btn-gas');
    const btnBrake = document.getElementById('btn-brake');

    const setGas = (val) => isAccelerating = val;
    const setBrake = (val) => isBraking = val;

    // Gas Events
    btnGas.addEventListener('mousedown', () => setGas(true));
    btnGas.addEventListener('mouseup', () => setGas(false));
    btnGas.addEventListener('mouseleave', () => setGas(false));
    btnGas.addEventListener('touchstart', (e) => { e.preventDefault(); setGas(true); });
    btnGas.addEventListener('touchend', (e) => { e.preventDefault(); setGas(false); });

    // Brake Events
    btnBrake.addEventListener('mousedown', () => setBrake(true));
    btnBrake.addEventListener('mouseup', () => setBrake(false));
    btnBrake.addEventListener('mouseleave', () => setBrake(false));
    btnBrake.addEventListener('touchstart', (e) => { e.preventDefault(); setBrake(true); });
    btnBrake.addEventListener('touchend', (e) => { e.preventDefault(); setBrake(false); });


    // --- Steering Wheel ---
    const wheelContainer = document.getElementById('steering-container');
    const wheelElement = document.getElementById('steering-wheel');
    let isDragging = false;
    let startAngle = 0;
    let currentRotation = 0;

    // Max visual rotation in degrees (e.g., 90 degrees left/right)
    const MAX_VISUAL_ROTATION = 90;

    const getAngle = (clientX, clientY) => {
        const rect = wheelContainer.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        // atan2 returns angle in radians from -PI to PI
        // -PI/2 is up (0 visual)
        return Math.atan2(clientY - centerY, clientX - centerX);
    };

    const updateSteering = (angleRad) => {
        // angleRad is the raw atan2 angle.
        // We want to map it so Up (-PI/2) is 0 degrees.
        // Right (0) is +90 degrees.
        // Left (PI or -PI) is -90 degrees (approximately).

        // Formula: degrees = (angleRad * 180/PI) + 90
        let deg = (angleRad * (180 / Math.PI)) + 90;

        // Normalize to -180 to 180 range
        // Example: Left (-PI) -> -180 + 90 = -90. Correct.
        // Example: Down (PI/2) -> 90 + 90 = 180. Correct.
        // Example: Right (0) -> 0 + 90 = 90. Correct.
        // Example: Up (-PI/2) -> -90 + 90 = 0. Correct.

        // Handle wrap-around just in case
        if (deg > 180) deg -= 360;
        if (deg < -180) deg += 360;

        // Clamp
        if (deg > MAX_VISUAL_ROTATION) deg = MAX_VISUAL_ROTATION;
        if (deg < -MAX_VISUAL_ROTATION) deg = -MAX_VISUAL_ROTATION;

        currentRotation = deg;
        wheelElement.style.transform = `rotate(${currentRotation}deg)`;

        // Map to inputSteering (-1 to 1)
        inputSteering = currentRotation / MAX_VISUAL_ROTATION;
    };

    const startDrag = (e) => {
        isDragging = true;
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;

        // For "Point At" control, we immediately snap to the angle?
        // Or we offset? "Point At" feels most natural for a visual wheel on screen.
        // Let's do Point At.

        let rawAngle = getAngle(clientX, clientY);
        // We actually want the delta if we want "turning".
        // But for a fixed on-screen control, often the user touches the top and drags left/right.
        // If they touch the bottom, left/right is reversed?

        // Let's implement a robust "Delta" approach?
        // No, Point At is easiest to make bug-free for a prototype.
        // User touches right side -> wheel turns right.

        updateSteering(rawAngle); // Initial snap
    };

    const moveDrag = (e) => {
        if (!isDragging) return;
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;

        let rawAngle = getAngle(clientX, clientY);
        updateSteering(rawAngle);
    };

    const endDrag = () => {
        isDragging = false;
        // Auto center
        currentRotation = 0;
        inputSteering = 0;
        wheelElement.style.transform = `rotate(0deg)`;
    };

    wheelContainer.addEventListener('mousedown', startDrag);
    document.addEventListener('mousemove', moveDrag); // Document to catch slip-offs
    document.addEventListener('mouseup', endDrag);

    wheelContainer.addEventListener('touchstart', (e) => { e.preventDefault(); startDrag(e); });
    document.addEventListener('touchmove', (e) => { if(isDragging) { e.preventDefault(); moveDrag(e); } }, { passive: false });
    document.addEventListener('touchend', endDrag);
}

// Start
init();
