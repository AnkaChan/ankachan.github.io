---
title: Is Simulation Really Solved? My Take
date: '2026-12-08'
permalink: "/posts/2026/12/is-simulation-really-solved-my-take/"
excerpt: A pun, a limitation, and a bet.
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

Originally published on [X](https://x.com/AnkaHeChen/article/2130430126341190040).

![Is Simulation Really Solved? My Take](/images/blog/x-articles/take-1.jpg)

Some people complain about me claiming "Simulation is solved" in my post announcing  NeDO ([Neural Deformable Optimize](https://zhoujingyu.com/nedo/)r). I reflected on that and I decide to give my response. Do I believe that simulation is really solved?

First, that is a pun (a bad one). One intention is to say that the simulation we present is actually "solved" by an efficient solver with a well-defined physics based problem and controllable error. It is not just memorized or guessed like many one-shot neural simulator does.

Second, I admit that simulation is a much bigger term than this paper's content covers. There are many important problems in this this area, whose from is completely different from the problem that we are trying to solve in this paper, and NeDO may not be applicable to them. That is indeed a limitation I've overlooked, I admit that.

However, "simulation is solved", is more of a visionary speech rather than a description of the current state. **Most see to believe; few believe to see**. I am a believer of this brand new approach to tackle simulation challenges. As a simulation researcher who previously mainly focus on traditional numerical approaches, I know from my own work how that the progress in the simulation community has been incremental for so many years. At the same time, many problems in this area, despite their practical importance, show little hope of being solved by following the traditional path. Much current research, some of mine included, is trying to "climb the tallest tree to get to the moon." The field is waiting for a revolution, one that shifts the paradigm of how things are done and thereby eliminates the inherent drawbacks of the old ways. Hopefully, that new paradigm will let us build a rocket and eventually reach the moon. Neural networks are the solution I believe in.

So the true speech in my mind is more like: "Following this path, with some more research down the line, and the engagement of the community, I have a strong hope that most of the simulation problems I know of today, will be solved." This is the full statement, which the headline was too narrow to contain.

I hope that after a few years I will be proven correct. For now, let's let results will speak for themselves. See those dozens of integration/custom implementation/branch/porting of NeDO in the first 48 hours after it's released.

![Is Simulation Really Solved? My Take](/images/blog/x-articles/take-2.jpg)

![Is Simulation Really Solved? My Take](/images/blog/x-articles/take-3.jpg)

![Is Simulation Really Solved? My Take](/images/blog/x-articles/take-4.jpg)
