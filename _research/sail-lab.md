---
title: "Bio-Inspired Soft Robotic Manta Ray — SAIL Lab"
excerpt: "Soft robotics manta ray, supervised by Tianlu Wang."
demo: manta
collection: research
role: "Soft Robotics Research Assistant · SAIL Lab"
school: "University of Hawaiʻi at Mānoa"
dates: "May 2024 – May 2025"
gallery:
  - file: soft-fin.jpg
    alt: "Soft robotic manta ray with pneumatic fins in a water tank"
  - file: sail-setup.jpg
    alt: "Bench setup: the manta ray robot beside an Arduino Uno, a breadboard, a power supply and a red 3D-printed frame where two servo motors drive two syringes through gears"
    caption: "Bench setup: two servos push and pull the syringes that drive the fins"
  - file: sail-design-drawing.png
    alt: "Design drawings of the soft robotic manta ray body and fin with dimensions, plus the pneumatic bending actuator"
    caption: "Design drawings: manta ray body and fin geometry, and the pneumatic bending actuator dimensions"
  - file: sail-fabrication-process.png
    alt: "Fabrication process diagram: mix, de-gas, fill, cure, assemble"
    caption: "Silicone casting process: mix, de-gas, fill the molds, cure, and assemble"
  - file: sail-fabrication-photos.png
    alt: "3D-printed molds, silicone de-gassing in a vacuum chamber, and the cast silicone fins assembled"
    caption: "3D-printed molds, de-gassing the silicone in a vacuum chamber, and the cast fins assembled"
  - file: sail-actuator.png
    alt: "Pneumatic bending actuator bending under negative, zero, and positive pressure, shown as an illustration and as a prototype"
    caption: "Pneumatic bending actuator under ΔP < 0, ΔP = 0, and ΔP > 0 (a: illustration, b: prototype)"
  - file: sail-circuit.png
    alt: "Circuit schematic with an Arduino Uno, two servo motors, a Bluetooth module, and an 8 V power source"
    caption: "Control circuit: Arduino Uno driving two servo motors, with a Bluetooth module and an 8 V supply"
  - file: sail-motion-sequence.png
    alt: "Four frames of the soft robot prototype moving at 0, 1, 2, and 4 seconds"
    caption: "Prototype motion sequence at t = 0, 1, 2, and 4 s"
tech: ["Soft robotics", "Onshape", "Arduino / C++", "Pneumatics"]
date: 2025-05-01
redirect_from: /portfolio/portfolio-4/
header:
  teaser: portfolio/soft-fin.jpg
---

I designed and iterated pectoral fin prototypes cast in Dragon Skin silicone from FDM-printed molds, then wrote the embedded software that drives their pneumatic actuation.

### How it works

Each fin carries a soft actuator made of seven silicone cells on a flat strip. Raising the air pressure makes the cells swell and push against each other, which curls the fin down. Lowering it below the surrounding pressure lifts the fin slightly. Switching between the two makes the fin flap.

The air comes from two syringes in a 3D-printed frame. An Arduino Uno turns two servo motors, and gears turn that rotation into a straight push or pull on each plunger. Clear tubes carry the air to the fins.

![Bench setup: the manta ray robot beside an Arduino Uno, a breadboard, a power supply and a red 3D-printed frame where two servo motors drive two syringes through gears]({{ site.baseurl }}/images/portfolio/sail-setup.jpg)
*Bench setup: the robot, the Arduino and power supply, and the servo-driven syringes.*

### What I did

* Designed iterative pectoral fin prototypes in Onshape, fabricated as FDM-printed molds cast in Dragon Skin silicone rubber
* Wrote embedded C++ control software on Arduino to automate PWM-driven pneumatic servo actuation, enabling repeatable fin motion for lab testing
* Built a Python tool that analytically computes the 3D magnetic field of an N52 magnet at arbitrary points, validated to >90% accuracy against a 3-axis magnetometer
