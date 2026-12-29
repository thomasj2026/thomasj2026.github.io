---
title: "Distributed Invariant EKF for Drone Swarm State Estimation"
excerpt: "A distributed invariant EKF on SE₂(3) for four-quadrotor cooperative localization with one GPS, under communication delay and packet loss."
section: experience
demo: swarm
collection: portfolio
role: "GNC Engineer · GeoDesiC Lab, and MAE 6870 course project"
dates: "Aug 2026 – Dec 2026"
tech: ["Lie groups", "Invariant EKF", "PyBullet", "Python"]
date: 2026-12-03
gallery:
  - file: dinekf-fig1.png
    alt: 'Four quadrotors in PyBullet with the sensing topology'
    caption: 'Fig. 1. PyBullet simulation and sensing topology: only drone 0 has GPS; drones 1 and 3 are one hop away and drone 2 is two hops away.'
  - file: dinekf-fig8.png
    alt: 'Simulation and estimation pipeline diagram'
    caption: 'Fig. 2. Pipeline: PyBullet flight, sensor models, communication network, and distributed filters.'
  - file: dinekf-fig7.png
    alt: 'Quadrotor rigid-body model'
    caption: 'Fig. 3. Quadrotor rigid-body model and navigation state on SE₂(3).'
  - file: dinekf-fig9.png
    alt: 'Timeline of the four delayed-message strategies'
    caption: 'Fig. 4. Delayed-message strategies: Ignore, Discard, Replay, and Transport.'
  - file: dinekf-fig2.png
    alt: 'Follower RMSE and ANEES vs. communication delay'
    caption: 'Fig. 5. Follower RMSE (a) and ANEES consistency (b) vs. communication delay, 30 trials per point.'
  - file: dinekf-fig3.png
    alt: 'Transport vs. Replay fidelity and computation cost'
    caption: 'Fig. 6. Transport vs. Replay: state fidelity and per-message computation cost.'
  - file: dinekf-fig4.png
    alt: 'Settling time and divergence heatmaps for DInEKF and DEKF'
    caption: 'Fig. 7. Settling time and divergence vs. delay and initial heading error: the DInEKF never diverges, while the DEKF fails at 150° and above.'
  - file: dinekf-fig5.png
    alt: 'Formation snapshots and position uncertainty over time'
    caption: 'Fig. 8. Collective position uncertainty for a median-error run, with initial and settled formation snapshots.'
  - file: dinekf-fig6.png
    alt: 'Communication graph comparison'
    caption: 'Fig. 9. Communication graphs (chain, ring, star, complete) and the resulting localization accuracy.'
  - file: dinekf-fig11.png
    alt: 'Drone 2 trajectories and errors at three delays'
    caption: 'Fig. 10. Drone 2 trajectories and error histories at 100, 300, and 500 ms delay.'
  - file: dinekf-fig10.png
    alt: 'Divergence vs. delay, jitter, packet loss, and IMU noise'
    caption: 'Fig. 11. Divergence vs. delay, jitter, packet loss, and IMU noise at 150° initial yaw error.'
  - file: dinekf-fig12.png
    alt: 'Sensitivity to sensor noise'
    caption: 'Fig. 12. Sensitivity to GPS, inertial, range, and bearing noise.'
  - file: dinekf-fig13.png
    alt: 'Absolute vs. relative formation error vs. GPS quality'
    caption: 'Fig. 13. Absolute localization vs. relative formation error as anchor GPS quality varies.'
header:
  teaser: portfolio/dinekf-fig1.png
---

Characterized a distributed invariant extended Kalman filter (DInEKF) on SE₂(3) against a conventional distributed error-state EKF for four quadrotors that localize cooperatively when only one of them has GPS. Tested both filters under sensor noise, communication delay, jitter, and packet loss.

* Simulated four Crazyflie quadrotors in PyBullet with IMU, RTK GPS (anchor only), UWB range, and camera bearing models, and a network with delay, jitter, packet loss, and FIFO ordering
* Fused neighbor estimates with weighted split covariance intersection, keeping two 9×9 covariances per drone instead of a centralized 36×36 matrix
* Compared four delay strategies: at 500 ms, Replay and Transport kept follower RMSE at 3.3 and 3.5 cm versus 1.34 m when delay was ignored, and Transport was 3.8× faster per message than Replay at 200 ms
* The DInEKF never diverged in 720 trials and settled within 2.6 s, while the DEKF diverged in 42.9% of trials and failed at every initial heading error of 150° and above
* In closed-loop formation flight at 200 ms delay, Transport cut formation error from 20.0 cm (delay ignored) to 4.6 cm, against 3.0 cm with ground truth

## How it works

Drone 0 has GPS. The others measure where their neighbors are relative to themselves and combine that with the position each neighbor sends by radio. That message describes the past by the time it arrives. The project compares four ways to handle it:

* **Ignore:** use the old position as if it were current
* **Discard:** drop messages older than a set limit
* **Replay:** go back to the time the message was sent, fuse it there, and rerun every later step
* **Transport:** compute the correction at the send time and carry it forward in closed form, with no rerun

