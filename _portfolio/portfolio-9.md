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

Can a self-driving car track the vehicle ahead better by changing its own speed? I built the perception, state estimation and speed-planning loop in CARLA and compared it with a fixed cruise speed over 100 runs in clear weather and fog.

## Results

* **Better tracking:** median tracking availability rose from 52.3% to 91.6% in clear weather and from 39.8% to 75.8% in fog
* **Safer following:** time spent under 2 s to collision fell in all ten seed pairs in both conditions (p = 0.002), with no collisions
* **Position error:** RMSE fell from 3.36 to 1.38 m in clear weather and from 3.89 to 2.10 m in fog, though not significantly over ten seed pairs (p > 0.05)
* **Limits:** the gains held with correlated ego-localization error, but the filter became overconfident

## What I built

* **Perception:** a LiDAR pipeline with ground removal, bird's-eye-view clustering and L-shape fitting
* **Estimation:** a CTRV extended Kalman filter for the lead car's rear face, with range-dependent noise fitted on 6,700 measurements and validated on 33,000
* **Planning:** a receding-horizon planner that scores 11 accelerations over 3 s by expected uncertainty, speed, effort and safe gap, with a recovery mode when the target is lost

## How it works

A LiDAR sees a distant car with fewer points and more noise. The car cannot change the weather, but it can change how far back it drives. At each step the planner predicts how uncertain the lead car's position would be for each acceleration, then picks the best trade between a sharp view, speed, effort and a safe gap.
