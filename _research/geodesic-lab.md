---
title: "Quadrotor State Estimation and Control — GeoDesiC Lab"
excerpt: "State estimation and control for quadrotors at Cornell, supervised by Jake Welde."
section: experience
demo: attitude
collection: research
role: "GNC Engineer · GeoDesiC Lab"
dates: "Sep 2026 – Present"
tech: ["State estimation", "Control", "Quadrotors"]
date: 2026-08-31
redirect_from: /portfolio/portfolio-7/
gallery:
  - file: geodesic-logo.png
    alt: "GeoDesiC Lab logo"
  - text: "More images coming soon"
header:
  teaser: portfolio/geodesic-logo.png
---

I work on state estimation and control for quadrotors in Cornell's [GeoDesiC Lab](https://geodesic.mae.cornell.edu/), supervised by Jake Welde.

## The problem

A quadrotor can only push along its own up direction. To follow a path it has to tilt, and to tilt correctly it has to know where it is and which way it points.

* **IMU:** an accelerometer and gyro report hundreds of times a second, but their small errors add up and the estimate drifts away in seconds
* **Vicon cameras:** cameras around the room locate markers on the drone to about a millimeter, but they are slower and can lose sight of it
* **Fusing both:** a filter predicts with the IMU, corrects with the cameras, rejects bad frames and carries the drone through short gaps
* **Control:** the controller compares the estimate with the path and tilts the drone to point its thrust the right way
