---
title: "Quadrotor State Estimation and Control — GeoDesiC Lab"
excerpt: "State estimation and control for quadrotors, supervised by Jake Welde."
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

Working in Cornell's [GeoDesiC Lab](https://geodesic.mae.cornell.edu/) on state estimation and control for quadrotors, supervised by Jake Welde.

## The problem in the demo

A quadrotor can only push along its own up direction, so to follow a path it has to tilt, and to tilt correctly it has to know where it is and which way it points.

* **IMU on board:** an accelerometer and gyro report hundreds of times a second. Adding up their readings gives position and tilt, but the errors add up too, and the estimate drifts away in seconds.
* **Vicon cameras:** cameras around the room locate reflective markers on the drone to about a millimeter. They are slower, they lose the drone when something blocks the view, and they sometimes mix up two markers.
* **Both together:** a filter predicts with the IMU and corrects with the cameras. It estimates the IMU's own errors, ignores camera frames that cannot be right, and carries the drone through short gaps.
* **Control:** the controller compares the estimate with the path, works out the push it needs, and tilts the drone to point its thrust that way.

