---
title: "Active Perception, Localization, and Control for an Autonomous Car"
excerpt: "Uncertainty-aware speed control that keeps a lead vehicle in reliable LiDAR range, evaluated over 100 CARLA runs in clear weather and fog."
top: 2
demo: follow
collection: portfolio
role: "MAE 5810 Course Project · Cornell University"
dates: "Aug 2026 – Dec 2026"
tech: ["LiDAR", "CARLA", "EKF", "MPC", "Python"]
date: 2026-12-02
gallery:
  - file: cruise-fig4.jpg
    alt: 'CARLA chase view and overhead LiDAR sweep'
    caption: 'Fig. 1. CARLA Town03: chase view of the Tesla Model 3 ego and Audi A2 lead (left) and overhead LiDAR sweep colored by height (right).'
  - file: cruise-fig5.jpg
    alt: 'CARLA camera views in clear weather and fog'
    caption: 'Fig. 2. CARLA camera views of the same scene in clear weather (top) and fog (bottom).'
  - file: cruise-fig6.png
    alt: 'Closed-loop architecture block diagram'
    caption: 'Fig. 3. Closed-loop architecture: the target estimate drives the active speed planner, and shared safety and traffic-light limits cap the speed.'
  - file: cruise-fig1.png
    alt: 'LiDAR beam geometry and range-dependent uncertainty ellipses'
    caption: 'Fig. 4. LiDAR geometry: vertical beam layout and range-dependent 2σ measurement uncertainty in the ego frame.'
  - file: cruise-fig7.png
    alt: 'Detection probability, noise model, and measured error vs. range'
    caption: 'Fig. 5. Sensor model: detection probability and noise vs. range (left), and measured RMS error against the fitted model (right).'
  - file: cruise-fig2.png
    alt: 'Planner rollout covariance and cost terms'
    caption: 'Fig. 6. Planner rollout: expected position covariance per candidate acceleration (a) and cost terms (b); +1 m/s² is chosen.'
  - file: cruise-fig3.png
    alt: 'Gauss–Markov pose error and measurement noise contributions'
    caption: 'Fig. 7. Gauss–Markov ego-pose error (a) and its contribution to measurement noise vs. range (b).'
  - file: cruise-fig8.png
    alt: 'Paired-seed comparisons of availability and TTC'
    caption: 'Fig. 8. Paired-seed comparisons in clear weather (top) and fog (bottom): availability, tracking within 1 m, and ticks with TTC < 2 s.'
  - file: cruise-fig9.png
    alt: 'Tracking status share by agent and weather'
    caption: 'Fig. 9. Share of ticks by tracking status over ten seeds; range is the dominant baseline loss.'
  - file: cruise-fig10.png
    alt: 'Position error vs. true range'
    caption: 'Fig. 10. Position error vs. true range: medians (solid) and 90th percentiles (dashed).'
  - file: cruise-fig11.png
    alt: 'Localization-error robustness results'
    caption: 'Fig. 11. Robustness to ego localization error: range-binned median error (a) and per-run median NEES (b).'
  - file: cruise-fig12.png
    alt: 'Range, covariance, and speed time histories for one run'
    caption: 'Fig. 12. Clear-weather seed 1: lead range, position covariance trace, and ego speed; strips mark untracked intervals.'
header:
  teaser: portfolio/cruise-teaser.jpg
---

This project asked whether a self-driving car can track a lead vehicle better with LiDAR by adjusting its own speed. I built the perception, state estimation and uncertainty-aware speed control loop in CARLA, and compared it with a fixed cruise-speed baseline over 100 runs in clear weather and fog.

### How it works

A LiDAR sees a distant car with fewer points and more noise. The car cannot change the weather, but it can change how far back it drives. At each step the planner tries 11 accelerations, predicts how uncertain the lead's position would be over the next 3 s for each one, and picks the best trade between a sharp view, speed, effort and a safe gap. If the lead is lost, it switches to a mode that tries to find it again.

### What I built

* A LiDAR pipeline (ground removal, bird's-eye-view clustering, L-shape fitting) and a CTRV extended Kalman filter for the lead's rear face, with range-dependent noise fitted on 6,700 measurements and validated on 33,000
* A receding-horizon speed planner that scores 11 candidate accelerations over a 3 s horizon by expected position covariance, speed, effort and safe-gap terms, plus a reacquisition mode when the target is lost

### Results

* Median tracking availability rose from 52.3% to 91.6% in clear weather and from 39.8% to 75.8% in fog. All-tick position RMSE fell from 3.36 to 1.38 m and from 3.89 to 2.10 m (not significant at p < 0.05 over ten seed pairs)
* Ticks with time-to-collision under 2 s fell in all ten seed pairs in both conditions (p = 0.002), with no collisions
* The gains held with correlated ego-localization error, while position NEES showed the filter becoming overconfident
