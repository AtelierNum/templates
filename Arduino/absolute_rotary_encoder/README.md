---
template: true
title: Absolute Rotary Encoder
thumbnail: thumbnail.jpg
description: How to use an Absolute Contacting Encoder from Bourns with an Arduino
language: en
tags:
  - encoder
  - absolute
  - arduino
---

# Absolute Rotary Encoder

**Level** : ![](https://img.shields.io/badge/Level-Intermediate-yellow)

## What does it do ? ✨

This template shows you how to use an absolute rotaty encoder from Bourns, the one which is compact and can run on 5V due to its single track grey code design.

## What hardware is needed ? 💾 🔌

- an Arduino Uno
- a USB-B <>  USB-A cable
- a rotary encoder
- a bunch of dupont cables

## Software dependencies 🌈 📂

- none, beside the Arduino IDE

## How to run ? 🚀

- as usual
  - open the sketch
  - wire your components correctly
  - plug the arduino
  - upload the sketch to the arduino

### Circuit

![](circuit.png)

## How to modify ? 🔩 🔨

There isn't much to modify, the sketch comes with a `readEncoder()` function that gives you the position of the encoder.

It makes use of an array for the pin numbers that way we can easily loop through them to initialize and read them.

## Additional resources 📄 📗

You'll find the datasheet of the encoder provided with this template.
