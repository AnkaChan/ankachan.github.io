---
title: Long Lasting Problems in Simulation Solved by NeDO
date: '2026-12-15'
permalink: "/posts/2026/12/long-lasting-problems-in-simulation-solved-by-nedo/"
excerpt: Simulation for everyone, simulation without compromises and a physics AI
  that generalizes.
tags:
- simulation
- NeDO
layout: single
author_profile: true
read_time: true
comments: true
share: true
related: true
---

Originally published on [X](https://x.com/AnkaHeChen/article/2132915143940202724).

![Long Lasting Problems in Simulation Solved by NeDO](/images/blog/x-articles/nedo-1.jpg)

## What does NeDO Solve

In my opinion, NeDO has solved many important long-standing problems in simulation, and I don't think many people have understood this enough. NeDO is not just a fast neural network that replaces a traditional solver. It does things traditional solvers can't do.

## Democratizing Simulation

For years, the simulation community has been such an exclusive and niche community, heavily due to the prohibitive prerequisites that are required to work in this area. Those prerequisites include, but not limited to: graduate-level physics and mathematics skills, high programming skills, expensive workstations to run simulations. However, NeDO changed them all.

- **Less expertise.** For a new type of physics, you write its energy. You do not design a preconditioner or a new solver. Stitching, plasticity and fracture run with no change to the network.
- **Less effort.** Training takes 45 minutes and needs no data set. A new type of physics is one retraining, not one research project.
- **Less hardware.** The network has 113,574 parameters. One consumer GPU trains it and runs every experiment in this email. It also runs in a browser:[try the interactive WebGPU demo](https://ankachan.github.io/nedo-demos/#cloth)

## A Physics AI that Generalizes

Most neural simulators learn to predict the next state from trajectories that an analytical solver generates. The dynamics they learn are specific to the embodiment, so out-of-distribution generalization is always a problem.

NeDO learns something different: a reusable neural iterative optimizer. The network reads only the gradients of the potential, and this gradient-based interface fully decouples it from the physical model. Thus NeDO is not tied to one type of physics, and it is not tied to the distribution of the data it was trained on. This design delivers high accuracy, strong generalization, and robust handling of complex hard constraints such as contact.

NeDO also works well on out-of-distribution data. For extreme outliers, fine-tuning is easy, because the network is small and training is unsupervised. For rigid bodies and MPM, we retrained the network.

[Jingyu Zhou on adapting NeDO from cloth to Eulerian smoke simulation (December 10, 2026).](https://x.com/zhojyu/status/2131040843016646993)

<video poster="https://pbs.twimg.com/amplify_video_thumb/2131039712752357376/img/bk8R-Gtv76UtS5rh.jpg?name=small&amp;format=webp" controls="controls" playsinline="playsinline" preload="metadata" style="max-width: 100%; height: auto;"><source src="https://video.twimg.com/amplify_video/2131039712752357376/vid/avc1/1544x856/r0Q5KkqRSFqrfByt.mp4?tag=29" type="video/mp4"><a href="https://video.twimg.com/amplify_video/2131039712752357376/vid/avc1/1544x856/r0Q5KkqRSFqrfByt.mp4?tag=29">Watch the original video.</a></video>

<video src="https://video.twimg.com/tweet_video/HZdQQOcbYAAriON.mp4" controls="controls" loop playsinline="playsinline" preload="metadata" style="max-width: 100%; height: auto;"><a href="https://video.twimg.com/tweet_video/HZdQQOcbYAAriON.mp4">Watch the original video.</a></video>

## Addressing the Characteristic Drawbacks of Traditional Solvers

The first thing is the characteristic drawbacks of traditional solvers. Categorizing by the domain the solver sees in one iteration, solvers can be divided into two types: local solvers (VBD, XPBD) and global solvers (Newton's method).

**High resolution problems.** Local solvers converge slowly at high mesh resolution due to slow information propagation. However, our method converges very efficiently, even if the resolution goes up to 500K vertices, whereas VBD exhibits severe overstretch at this point. See the figure below.

![High-resolution simulation comparison between NeDO and VBD](/images/blog/x-articles/nedo-2.jpg)

**Stability under extreme deformations.** Global solvers are expensive per iteration and prone to numerical instability under extreme deformation. As shown below, NeDO is robust with extreme deformation, being able to recover from random initialization or a degenerate flattened state where Newton's method will straight up fail.

![Recovery from extreme deformation](/images/blog/x-articles/nedo-3.jpg)

![Recovery from a degenerate flattened state](/images/blog/x-articles/nedo-4.jpg)

**Stiffness ratio and mass ratio problems.** Depending on the formulation of the problem, solvers can be categorized into primal solvers and dual solvers. Primal solvers converge slowly when stiff and soft materials are mixed. Figure below bends a cantilever beam whose segments alternate between two stiffnesses a factor of a hundred apart. With 15 iterations NeDO is within 1.0 mm of the converged solution, while VBD is still 110 mm away.

Dual solvers converge slowly when heavy and light parts are coupled. On a hanging beam with a density ratio of 100, NeDO, trained only on garments, is within 0.5 mm of the converged solution after 5 iterations, where XPBD is 57 mm away.

![Stiffness and mass ratio comparisons](/images/blog/x-articles/nedo-5.jpg)
