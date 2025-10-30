/*
    Little Puzzle Game
    - A simple match 3 style puzzle game
    - Uses a high resolution texture
    - Tracks high score in local storage
    - Control with mouse or touch
    */

"use strict";

// import LittleJS module
import * as LJS from "littlejsengine";
import { vec2 } from "littlejsengine";

///////////////////////////////////////////////////////////////////////////////
// do not use pixelated rendering
LJS.setCanvasPixelated(false);
LJS.setTilesPixelated(false);
LJS.setGamepadsEnable(true);
// LJS.setTouchGamepadEnable(true);

///////////////////////////////////////////////////////////////////////////////
// Startup LittleJS Engine
LJS.engineInit(
  gameInit,
  gameUpdate,
  gameUpdatePost,
  gameRender,
  gameRenderPost,
  ["gears.png", "carpic.png", "controller.png", "logo.png"]
);
const gearPngPos = vec2(20, -10);

const MS_TO_KMPH = 3.6;

const gearShaftMap = {
  1: {
    pos: vec2(-0.7, 0.7),
    ccPos: gearPngPos.add(vec2(-2.3, +2)),
    maxV: 20 / MS_TO_KMPH,
    minV: 0,
  },
  2: {
    pos: vec2(-0.7, -0.7),
    ccPos: gearPngPos.add(vec2(-2.3, -2)),
    maxV: 40 / MS_TO_KMPH,
    minV: 20 / MS_TO_KMPH,
  },
  3: {
    pos: vec2(0, 1),
    ccPos: gearPngPos.add(vec2(0, +2)),
    maxV: 60 / MS_TO_KMPH,
    minV: 40 / MS_TO_KMPH,
  },
  4: {
    pos: vec2(0, -1),
    ccPos: gearPngPos.add(vec2(0, -2)),
    maxV: 80 / MS_TO_KMPH,
    minV: 60 / MS_TO_KMPH,
  },
  5: {
    pos: vec2(0.7, 0.7),
    ccPos: gearPngPos.add(vec2(+2.3, +2)),
    maxV: 200 / MS_TO_KMPH,
    minV: 80 / MS_TO_KMPH,
  },
  N: { ccPos: gearPngPos, maxV: 0, minV: 0 },
};

let currentGear = "N";
// todo store in local storage
let highScore = 0,
  score = 0;

function setCurrentGear(inputPos) {
  let gearMatched = false;

  if (!LJS.gamepadIsDown(6, 1)) {
    // should not change gear if clutch is not pressed
    return;
  }

  Object.entries(gearShaftMap).forEach(([k, v]) => {
    if (!v.pos) {
      return;
    }
    const d = v.pos.distanceSquared(inputPos);
    if (d < 0.1) {
      gearMatched = true;
      currentGear = k;
    }
  });
  if (!gearMatched) currentGear = "N";
}

let isRacing = false,
  isRaceEnded = false,
  isCountDownGoing = false;

let currVelocity = 0;

const TIME_OUT = 3000;

const carEngineNoise = new LJS.SoundInstance(
    new LJS.SoundWave("car-engine-noise.mp3"),
    10,
    undefined,
    undefined,
    true,
    true
  ),
  carEngineRev = new LJS.SoundInstance(
    new LJS.SoundWave("car-engine-revving.mp3"),
    10,
    undefined,
    undefined,
    true,
    true
  );

class MileStone extends LJS.EngineObject {
  constructor(pos, color) {
    super(pos, vec2(10, 0.1));
    this.color = color;
  }
}

let mileStones = [];
let startTime = 0;

const ACCELERATION = 0.1;

let countDownTimer;

function getVelocityInKmph(currV) {
  return currV * MS_TO_KMPH;
}

function physics() {
  // add velocity to milestones

  const gearData = gearShaftMap[currentGear];

  if (
    LJS.gamepadIsDown(7, 1) &&
    !LJS.gamepadIsDown(6, 1) &&
    currentGear !== "N"
  ) {
    if (Math.abs(currVelocity) < gearData.minV) {
      currVelocity += ACCELERATION / (gearData.minV - currVelocity);
    } else if (Math.abs(currVelocity) < gearData.maxV) {
      currVelocity += ACCELERATION;
    }
    carEngineNoise.pause();
    carEngineRev.resume();
  } else {
    // deceleration
    if (currVelocity > 0) {
      currVelocity -= ACCELERATION;
      carEngineNoise.resume();
      carEngineRev.pause();
      // complete stop
    } else {
      currVelocity = 0;
      carEngineNoise.pause();
      carEngineRev.pause();
    }
  }

  mileStones.forEach((ms) => {
    if (ms.pos.y > -25) ms.velocity = vec2(0, (-1 * currVelocity) / 60);
    else {
      ms.velocity = vec2(0, 0);
    }
  });
}

function gameReset() {
  mileStones.forEach((ms) => {
    ms.destroy();
  });
  mileStones = [];
  isRaceEnded = false;
  isRacing = false;
  startTime = 0;
  score = 0;
  currVelocity = 0;
  currentGear = "N";
  for (let i = 0; i < 10; i++) {
    mileStones.push(
      new MileStone(vec2(0, i * 50 - 7), i === 0 ? LJS.WHITE : LJS.YELLOW)
    );
  }
}

function gameInit() {
  // called once after the engine starts up
  // setup the game
  LJS.setCanvasFixedSize(LJS.vec2(1920, 1080)); // 1080p

  gameReset();
}

function gameUpdate() {
  // called every frame at 60 frames per second
  // handle input and update the game state
  const gamepadButton = LJS.gamepadStick(1, 1);
  setCurrentGear(gamepadButton);

  if (!isRacing) {
    carEngineNoise.pause();
    carEngineRev.pause();
    if (LJS.gamepadWasReleased(0, 1) && !isCountDownGoing) {
      if (isRaceEnded) {
        gameReset(); // todo add counter
      }
      isCountDownGoing = true;
      countDownTimer = new Date();
      setTimeout(() => {
        isRacing = true;
        startTime = new Date();
        isCountDownGoing = false;
      }, TIME_OUT);
    }
    return;
  } else {
    if (LJS.gamepadWasReleased(0, 1)) {
      isRaceEnded = true;
      isRacing = false;
    }
  }

  if (mileStones[9].pos.y <= -7) {
    score = (new Date() - startTime) / 1000;
    if (!highScore || score < highScore) highScore = score; // todo celebrations
    isRaceEnded = true;
    isRacing = false;
  }

  physics();
}

function gameUpdatePost() {
  // called after physics and objects are updated
  // setup camera and prepare for render
}

function gameRender() {
  // called before objects are rendered
  // draw any background effects that appear behind objects
  LJS.drawRect(vec2(0, 0), vec2(10, 40), LJS.GRAY);
}

function gameRenderPost() {
  // called after objects are rendered
  // draw effects or hud that appear above all objects
  // draw car
  LJS.drawTile(
    vec2(0, -10),
    LJS.vec2(2.16, 6),
    LJS.tile(0, vec2(864, 2400), 1)
  );
  LJS.drawTile(gearPngPos, LJS.vec2(10, 10), LJS.tile(0, 512));
  LJS.drawCircle(gearShaftMap[currentGear].ccPos, 1, LJS.YELLOW);

  mileStones.forEach((ms, index) => {
    LJS.drawText(`${index * 50}m`, vec2(7, ms.pos.y), 1, LJS.YELLOW);
  });

  LJS.drawText(currentGear, vec2(25, -15), 2, new LJS.Color(21, 23, 203, 0.78));
  LJS.drawText(
    `${Math.floor(getVelocityInKmph(currVelocity))} Km/h`,
    vec2(-25, -15),
    2,
    new LJS.Color(21, 23, 203, 0.78)
  );

  highScore = 10;

  if (highScore) {
    LJS.drawText(
      `Best time: ${highScore}s`,
      vec2(-20, 5),
      1,
      LJS.YELLOW,
      undefined,
      undefined,
      "left"
    );
  }

  // draw controls
  LJS.drawTile(vec2(20, 10), LJS.vec2(10, 10), LJS.tile(0, vec2(512, 512), 2));
  // draw logo
  LJS.drawTile(
    vec2(-28, 12),
    LJS.vec2(5, 5),
    LJS.tile(0, vec2(512, 512), 3),
    LJS.WHITE
  );
  LJS.drawText("SHIFT", vec2(-28, 9.5), 1, LJS.WHITE);
  LJS.drawText(
    "*This game requires a controller.",
    vec2(-26, 8.5),
    0.5,
    LJS.RED
  );

  // render countdown
  if (isCountDownGoing) {
    LJS.drawTextOverlay(
      `${Math.ceil((3000 - (new Date() - countDownTimer)) / 1000)}`,
      vec2(0, 0),
      18,
      LJS.WHITE,
      1,
      LJS.BLACK
    );
    return;
  }

  if (!isRacing) {
    if (isRaceEnded)
      LJS.drawTextOverlay(
        `Race Time: ${score}s \nPress A/X to restart race`,
        vec2(0, 0),
        1.5,
        LJS.GREEN
      );
    else
      LJS.drawTextOverlay(
        "Press A/X to start race",
        vec2(0, 0),
        1.5,
        LJS.GREEN
      );
  }
  // render time
  if (isRacing) {
    LJS.drawText(
      `Current time: `,
      vec2(-20, 4),
      1,
      LJS.YELLOW,
      undefined,
      undefined,
      "left"
    );
    LJS.drawText(
      `${((new Date() - startTime) / 1000).toFixed(3)} s`,
      vec2(-14, 4),
      1,
      LJS.YELLOW,
      undefined,
      undefined,
      "left"
    );
  }
}
