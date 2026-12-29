---
permalink: /about/
title: "About"
description: "Thomas Istvan is from Oahu, Hawaii and a Master's student in Mechanical Engineering at Cornell University, studying Robotics and Controls."
layout: studio
redirect_from:
  - /about.html
---
<section class="sec top" data-tone="light" markdown="1">
<div class="face" markdown="1">
<div class="intro" markdown="1">

# About me

I am from Oahu, Hawaii and a current Master's student in Mechanical Engineering at Cornell University, where I study Robotics and Controls. Throughout my undergraduate studies and research experiences, I have developed an interest in path planning and control theory, specifically in areas such as optimal and model predictive control, reinforcement learning, and trajectory optimization, particularly for autonomous robots. 

At Cornell, I work under Steve Heim in the [LampLighter Lab](https://lamplighterlab.mae.cornell.edu/) and use robotics and machine learning to study how animals learn to move, and study biology to design better robots and algorithms. Additionally, I work in the [GeoDesiC Lab](https://geodesic.mae.cornell.edu/) on state estimation and control for quadrotors, supervised by Jake Welde.

Before Cornell, I graduated **Summa Cum Laude** from the University of Hawai'i at Mānoa with a B.S. in Mechanical Engineering, where I was fortunate to learn and be supervised by Dr. A. Zachary Trimble in the [RIP Lab](https://rip.eng.hawaii.edu/), working on an autonomous infrastructure inspection robot and an unmanned surface vessel, where I learned about design philosophy, low-level control in ROS 2, and sensor fusion for robust localization in dynamic and GPS-denied environments. I was also active in organizations such as Pi Tau Sigma Honor Society, American Society of Mechanical Engineers (ASME), and Institute of Electrical and Electronics Engineers (IEEE).

</div>
<img src="{{ site.baseurl }}/images/headshot.jpg" alt="Thomas Istvan">
</div>
</section>

<section class="sec" data-tone="light" style="padding-top:0" markdown="1">

<div class="split" markdown="1">

## Education

<div class="body" markdown="1">

* **M.Eng. in Mechanical Engineering** (Robotics & Controls concentration), Cornell University, Aug 2026 – May 2027
  * GPA: 4.14/4.0
  * Masters of Engineering Committee (MEC) Fellowship
* **B.S. in Mechanical Engineering, Summa Cum Laude**, University of Hawai'i at Mānoa, Aug 2023 – May 2026
  * GPA: 3.98/4.0
* **Relevant coursework**: Machine Learning, Robot Perception, Legged Robots, Model-Based Estimation, Optimization for Robotics, Swarm Robotics, Maritime Robotics, Soft Robotics, Manipulator Robotics, Continuum Mechanics

</div>
</div>

<div class="split" markdown="1">

## News

<div class="body" markdown="1">

Aug 2026
: Began as a Mechatronics Engineer Intern at ASML, migrating an industrial robot arm to ROS 2 and evaluating [vision-language-action (VLA) policies on a UR5e]({{ site.baseurl }}/portfolio/portfolio-15/).

Aug 2026
: Started as a Teaching Assistant for MAE 3260 (System Dynamics) at Cornell.

Aug 2026
: Started my graduate studies at Cornell University.

May 2026
: Graduated Summa Cum Laude (GPA 3.98) with a B.S. in Mechanical Engineering from the University of Hawai'i at Mānoa.

</div>
</div>

<div class="split" markdown="1">

## Work experience

<div class="body" markdown="1">

Nov 2026 – Present
: Graduate Research Assistant, [Lamp Lighter Lab](https://lamplighterlab.mae.cornell.edu/)

Sep 2026 – Present
: GNC Engineer, [GeoDesiC Lab]({{ site.baseurl }}/research/geodesic-lab/)

Aug 2026 – Dec 2026
: Mechatronics Engineer Intern, [ASML]({{ site.baseurl }}/portfolio/portfolio-5/)

May 2024 – Jul 2026
: Mobile Robotics Research Assistant, RIP Lab

Aug 2025 – May 2026
: Lead Systems Engineer, Team Kanaloa

May 2024 – May 2025
: Soft Robotics Research Assistant, SAIL Lab

</div>
</div>

<div class="split" markdown="1">

## Honors and awards

<div class="body" markdown="1">

* MEC Fellowship, $30,000, Cornell University
* Academic Tuition Scholarship, $6,000, Cornell University
* Manoa Academic Scholarship, $12,000, University of Hawai'i at Mānoa
* ASUH Research Scholarship, $1,000, University of Hawai'i at Mānoa
* Summa Cum Laude, B.S. Mechanical Engineering, GPA 3.98

</div>
</div>

<div class="split" markdown="1">

## Skills

<div class="body" markdown="1">

* **Software:** ROS 2, Python, MATLAB, Linux, Gazebo, KiCad, C++, PyTorch, MuJoCo, Git/GitHub
* **Mechanical & Hardware:** SolidWorks, Onshape, COMSOL Multiphysics, FDM & resin 3D printing, Arduino, Raspberry Pi, Teensy Microcontrollers, Soldering

</div>
</div>

<div class="split" markdown="1">

## Teaching

<div class="body" markdown="1">

{% for t in site.teaching %}### {{ t.title | replace: " — ", ", " }}
{: #teaching-{{ forloop.index }}}

{{ t.venue }}, {{ t.location }}
{: .where}

<div>{{ t.content | markdownify }}</div>
{% endfor %}

### Robotics resources

[Robotics resources and examples (GitHub)](https://github.com/thomasj2026/roboticsResources), work in progress. A growing collection of robotics learning resources and code examples. More coming soon.

</div>
</div>

<div class="split" markdown="1">

## Travel

<div class="body" markdown="1">

Places I have been to throughout my life. [Open the globe and photos]({{ site.baseurl }}/travel/)

<div class="duo">
<figure><img src="{{ site.baseurl }}/images/travel/oahu/oahu-hike.jpg" alt="Hike overlooking the coast, Oahu" loading="lazy"><figcaption>Hike overlooking the coast, Oahu</figcaption></figure>
<figure><img src="{{ site.baseurl }}/images/travel/ithaca/ithaca-sunset.jpg" alt="Sunset over the Cornell campus, Ithaca" loading="lazy"><figcaption>Sunset over the Cornell campus, Ithaca</figcaption></figure>
</div>

</div>
</div>

</section>
