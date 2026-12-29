---
title: "Bio-Inspired Soft Robotic Manta Ray — SAIL Lab"
excerpt: "A soft robotic manta ray with pneumatic silicone fins, supervised by Tianlu Wang."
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

I designed and built soft pectoral fins for a robotic manta ray, cast in silicone from 3D-printed molds, and wrote the embedded software that drives them with air.

## What I did

* **Fin design:** iterated fin prototypes in Onshape and cast them in Dragon Skin silicone from FDM-printed molds
* **Embedded control:** wrote Arduino C++ software that automates the servo-driven pneumatics, giving repeatable fin motion for lab testing
* **Magnetic modeling:** built a Python tool that computes the 3D field of an N52 magnet at any point, validated to over 90% accuracy against a 3-axis magnetometer

## How it works

Each fin carries a soft actuator made of seven silicone cells on a flat strip. Raising the air pressure makes the cells swell and push against each other, which curls the fin down. Lowering it lifts the fin slightly. Switching between the two makes the fin flap.

The air comes from two syringes. An Arduino Uno turns two servos, and gears turn that rotation into a straight push or pull on each plunger.

![Bench setup: the manta ray robot beside an Arduino Uno, a breadboard, a power supply and a red 3D-printed frame where two servo motors drive two syringes through gears]({{ site.baseurl }}/images/portfolio/sail-setup.jpg)
*Bench setup: the robot, Arduino, power supply and servo-driven syringes.*
