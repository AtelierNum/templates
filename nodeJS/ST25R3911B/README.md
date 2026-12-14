---
template: true
title: Read NFC tags from nodejs with waveshare's ST25R3911B devkit
thumbnail: thumbnail.jpg
description: This allows us to read any NFC tag present in the school, including the staff's.
language: en
tags:
  - NFC
---

# Read NFC tags from nodejs with waveshare's ST25R3911B devkit

**Level** : ![](https://img.shields.io/badge/Level-Intermediate-yellow)

![](thumbnail.jpg)

## What does it do ? ✨

This allows us to receive the messages emitted by waveshare's ST25R3911B devkit, when it's using the default firmware.

## What hardware is needed ? 💾 🔌

- waveshare's ST25R3911B devkit
- a computer

## Software dependencies 🌈 📂

- nodejs

## How to run ? 🚀

- connect the devkit to your computer
- on the devkit, select "NFC Test Demo"
- on your computer, run the command `node read-tags.js`
