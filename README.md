# CStoRate — Steam game tier list maker

[![Build status on main](https://img.shields.io/github/actions/workflow/status/Wallert/CStoRate/ci.yml?branch=main&label=build)](https://github.com/Wallert/CStoRate/actions/workflows/ci.yml?query=branch%3Amain)
[![Latest release](https://img.shields.io/github/v/release/Wallert/CStoRate?color=007ec6)](https://github.com/Wallert/CStoRate/releases/latest)
[![License](https://img.shields.io/github/license/Wallert/CStoRate?label=license&color=blueviolet)](LICENSE)

Rank your favourite Steam games, customise your tiers and share the finished board. No account required.

<a href="https://wallert.github.io/CStoRate/"><img src="docs/images/try-cstorate.svg" width="148" height="39" align="absmiddle" alt="Try CStoRate now"></a> &nbsp; **[Open&nbsp;tier&nbsp;list&nbsp;maker](https://wallert.github.io/CStoRate/)**

![A completed board with Portal 2, Elden Ring and Baldur’s Gate 3 in tier S and five more games ranked in tiers A and B.](docs/images/tier-list-preview.png)

## ✨ Features

- Find games by name, Steam store link or App ID.
- Drag cards between tiers, reorder games and customise row names and colours.
- Switch between horizontal banners and vertical posters in three sizes.
- Tap a card on your phone to choose a tier, or hold it to drag.
- Undo and redo up to 50 edits.
- Save multiple lists in **My Library** and keep a separate draft in each tab.
- Share a link, export a PNG or save an editable JSON file.

## 🚀 Getting started

Open the [tier list maker](https://wallert.github.io/CStoRate/), search for a game under **Add Games**, then drag it from the pool into a tier.

To run locally, download the repository and install a [supported version of Node.js](docs/DEVELOPMENT.md#run-locally). Launch `start.bat` on Windows or run `npm run dev` from the project folder. Open [localhost](http://127.0.0.1:8080/).

## 💾 Saving your work

CStoRate stores your lists in this browser. Before clearing site data or switching devices, use **Actions → Save JSON**. Choose **Load JSON** to restore the board.

## 🛠️ Built with

HTML · CSS · JavaScript · [Lucide](https://lucide.dev/) · [html2canvas](https://html2canvas.hertzen.com/)

## 📚 Documentation

[User guide](docs/USER_GUIDE.md) · [Development guide](docs/DEVELOPMENT.md) · [Changelog](docs/CHANGELOG.md) · [Releases](https://github.com/Wallert/CStoRate/releases)

## 📜 License

[MIT](LICENSE) © Vitalii / CStoRate
