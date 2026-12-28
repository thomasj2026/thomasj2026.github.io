---
title: "Modeling the Compliance of a 95A TPU FDM 3D-Printed Wheel"
excerpt: "An analytical thin-ring model of a 3D-printed magnetic wheel, validated against COMSOL to within 6% mean error."
demo: wheel
collection: portfolio
role: "ME 671 Course Project · University of Hawaiʻi at Mānoa"
dates: "Jan 2026 – May 2026"
tech: ["MATLAB", "COMSOL", "Fourier series", "Beam theory"]
date: 2026-05-02
gallery:
  - file: tpu-wheel.jpg
    alt: "Blue 95A TPU 3D-printed lattice wheel with a row of magnets along its bottom rim"
    caption: "95A TPU FDM-printed wheel with magnets along the rim"
  - file: tpu-wheel-2.jpg
    alt: "Blue 95A TPU 3D-printed wheel with a curved lattice spoke pattern and magnets along the bottom rim"
    caption: "Alternate wheel design with a curved lattice spoke pattern"
  - file: tpu-wheel-system.png
    alt: "Spoked wheel diagram with a fixed hub, robot weight load, and two magnet loads, plus material properties and assumptions"
    caption: "Modeled system: fixed hub with robot weight load (Case 1) and added magnet loads (Case 2)"
  - file: tpu-wheel-ring-model.png
    alt: "Governing equation for a thin elastic ring on a Winkler foundation, with rim bending stiffness and spoke stiffness definitions"
    caption: "Thin elastic ring on a Winkler foundation: governing equation and stiffness parameters"
  - file: tpu-wheel-fourier.png
    alt: "Fourier series expansion of the patch load and the resulting closed-form ring deflection"
    caption: "Fourier series solution for the patch load and ring deflection"
  - file: tpu-wheel-comsol-case1.png
    alt: "COMSOL von Mises stress plot of the deformed wheel and displacement along the contact patch for six pressures, robot weight only"
    caption: "COMSOL Case 1 (robot weight only): von Mises stress and contact-patch displacement"
  - file: tpu-wheel-comsol-case2.png
    alt: "COMSOL von Mises stress plot of the deformed wheel and displacement along the contact patch for six pressures, robot weight and magnet loads"
    caption: "COMSOL Case 2 (robot weight + magnet loads): von Mises stress and contact-patch displacement"
  - file: tpu-wheel-validation.png
    alt: "Analytical model vs COMSOL deflection over applied pressure for both load cases"
    caption: "Validation: corrected analytical model vs. COMSOL, 5.6% (Case 1) and 4.5% (Case 2) mean error"
header:
  teaser: portfolio/tpu-wheel-teaser.jpg
---

Built a simplified analytical model to predict how a 3D-printed magnetic-adhesion wheel deforms under robot weight and magnet loads, so wheel geometry can be tuned without relying on expensive FEA software.

## How it works

The model treats the rim as a thin elastic ring and the spokes as springs spread evenly around it. The ground pushes on a small patch at the bottom, and in the second load case the magnets pull on either side of it. A Fourier series turns that load into a sum of simple wave shapes, each with an exact solution, and adding them up gives the deformed rim. The demo above runs the same equation in reverse, pulling the wheel up while magnets hold its rim to a plate. Its forces are scaled to a tensile-tester run on an 85A wheel, not to the 95A wheel modeled here.

## What I did

* Modeled the rim as a thin elastic ring on a Winkler foundation, with the spokes lumped into an equivalent radial stiffness, and solved the patch-loaded ring analytically with a Fourier series
* Validated against COMSOL for two load cases (robot weight only, and robot weight plus magnet loads); the corrected model matched COMSOL with 5.6% and 4.5% mean error
* Swept spoke count, spoke width, and rim thickness to show that spoke geometry dominates wheel compliance while rim thickness has little effect

