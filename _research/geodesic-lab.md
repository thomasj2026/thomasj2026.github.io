---
title: "Quadrotor GNC Flight Stack — GeoDesiC Lab"
excerpt: "Building the guidance, navigation and control (GNC) flight stack for a quadrotor that flies with Vicon and an IMU, supervised by Jake Welde."
section: experience
demo: attitude
collection: research
role: "GNC Engineer · GeoDesiC Lab"
dates: "Sep 2026 – Present"
tech: ["ROS 2", "ros2_control", "Modular software architecture", "Error-state EKF", "Geometric control", "Vicon", "IMU", "Raspberry Pi CM4"]
date: 2026-08-31
redirect_from: /portfolio/portfolio-7/
gallery:
  - file: geodesic-logo.png
    alt: "GeoDesiC Lab logo"
  - text: "More images coming soon"
header:
  teaser: portfolio/geodesic-logo.png
---

I am building the guidance, navigation and control (GNC) flight stack for a quadrotor in Cornell's [GeoDesiC Lab](https://geodesic.mae.cornell.edu/), supervised by Jake Welde. It combines Vicon motion capture with an onboard IMU to work out how the drone is moving, then uses geometric control to fly it along a path. I am designing it as a scalable, plug-and-play architecture, so different estimators and controllers can be swapped in.

## What I'm working on

This work is in progress.

* **Plug-and-play architecture:** designing a scalable state estimation and control architecture where estimators and controllers are separate, interchangeable parts, so the lab can try a new one without rebuilding the rest of the stack
* **State estimation:** developing an error-state Extended Kalman Filter (EKF) that fuses Vicon and IMU data
* **Geometric control:** implementing a controller that works directly with the drone's full 3D rotation
* **Flight software:** building the stack with ROS 2 and ros2_control, to run onboard on a Raspberry Pi Compute Module 4

## Results so far

* **Handling Vicon dropouts:** cut the median position drift during 2-second dropouts from 0.61 m to 0.08 m, by tuning the filter's noise settings with a grid search and trusting Vicon's roll and pitch less
* **Gyroscope warm-up:** cut the drift as the sensor warms up from 745 to 10 degrees per hour (RMS), with a model of how its bias changes with temperature

## How it works

A quadrotor can only push along its own up direction. To follow a path it has to tilt, and to tilt correctly it has to know where it is and which way it points.

* **IMU:** an accelerometer and gyro report hundreds of times a second, but their small errors add up and the estimate drifts away in seconds
* **Vicon:** cameras around the room locate markers on the drone to about a millimeter, but they are slower and can lose sight of it
* **Error-state EKF:** the filter predicts the motion from the IMU and separately tracks the small error in that prediction. Each Vicon measurement corrects the error. Keeping the error small makes 3D rotation easier to handle
* **Geometric control:** the controller compares the estimate with the path and tilts the drone to point its thrust the right way. It uses the rotation itself instead of roll, pitch and yaw angles, which break down at some orientations
