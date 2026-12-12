# CStoRate user guide

[Open CStoRate](https://wallert.github.io/CStoRate/) · [Back to README](../README.md)

## Make your first tier list

1. In **Builder**, open **List Info** and give the board a title.
2. Under **Add Games**, type at least two characters in **Search on Steam** and choose a result. You can also paste a Steam store link or enter an App ID such as `620` in **Steam Link or App ID** and press Enter.
3. Move a game from the **Unassigned Games Pool** into a tier. For example, put Portal 2 in S and drag your next game beside it.
4. Select a tier label, change its name or colour and choose **Save Settings**. Use the arrows to reorder rows or **Add New Tier Row** to create one.
5. Select **Actions → Save List** to keep a named version in **My Library**.

On phones, tap **List Info**, **Add Games** or **Actions** to expand a panel. **Find in list** stays visible and searches the current board, including the pool. Choose a result to jump to the card.

## Move and remove games

| Control | How to use it |
| --- | --- |
| Mouse | Drag a card into a row or drop it beside another card to change the order. Drag it to the trash to remove it. |
| Touch | Swipe to scroll. Tap a card to choose a tier, return it to the pool or remove it. To drag, hold still for about half a second before moving. |
| Keyboard | Tab to a card and press Enter or Space to open the move menu. Use Tab to select an option and Enter to confirm. Escape closes the menu. |

**Card Format** switches between horizontal banners and vertical posters. **Card Size** changes how many cards fit in a row.

Deleting a tier returns its games to the pool. **Clear Tiers** moves all ranked games back to the pool and keeps the rows. **Reset All** empties the board and pool and restores the default settings.

## Undo and redo

Use the toolbar buttons or these shortcuts when you're outside a text field.

| Action | Windows and Linux | macOS |
| --- | --- | --- |
| Undo | Ctrl+Z | Cmd+Z |
| Redo | Ctrl+Y or Ctrl+Shift+Z | Cmd+Shift+Z |

History covers edits to the title, games and tiers, including **Clear Tiers** and **Reset All**. Search, card preferences and library operations stay outside history. Text fields use the browser's own shortcuts.

You can undo up to 50 changes. Large boards may keep fewer steps. Reloading, opening a different board or saving a conflict copy clears the history for that tab.

## Save and recover a board

| What you want to do | Where to go |
| --- | --- |
| Continue the current draft | Reload the same tab. A new tab starts from the most recent draft. |
| Update a named list | Choose **Actions → Save List**. Autosave updates your draft separately. |
| Try a different ranking | In **My Library**, choose **Clone**, then **Load** the copy. |
| Recover work from a closed tab | Open **My Library → Drafts from other tabs** and choose **Open copy**. |
| Get back the board you just replaced | Choose **Actions → Restore previous board**. |

CStoRate keeps a copy of your current board when you load JSON, open a share link, load a saved list or use **Reset All**. This recovery slot survives a reload. Using **Restore previous board** again switches back.

Drafts and saved lists belong to the current browser profile and site address. The hosted site and a local server have separate libraries. Closed tabs can leave drafts in storage. Use **Discard** only for drafts you no longer need.

**If the save status shows an error, choose Actions → Save JSON before closing the tab.** Browser storage may be full or blocked. Save a JSON backup before clearing site data.

### When two tabs edit the same list

A tab with no local changes can pick up a newer saved version automatically. If your changes conflict when you save, you can choose one of three options.

- **Save as a new copy** keeps both versions. Use this if you're unsure which edits to keep.
- **Load latest version** opens the newer list. Your current board goes into the recovery slot.
- **Cancel** leaves your edits in place so you can review them.

If another tab deleted the saved list, you can still save your work as a new copy.

## Share or export

| Option in Actions | What you get |
| --- | --- |
| **Share Link** | A link to a snapshot of the board, including the pool. Later edits won't change that link. Use the hosted site to make a link friends can open. |
| **Export PNG** | An image of the ranked board. Move games out of the pool first if you want them in the picture. |
| **Save JSON** | An editable backup of one board. Transfer the file and choose **Load JSON** on the other device. |

## Limits and troubleshooting

- A board can contain up to **50 tiers** and **1,000 games**, including the pool.
- JSON imports can be up to **5 MiB** with up to **3 MiB** of combined image strings. Share links allow up to **500,000 encoded characters**. Use JSON if a link is too long.
- If Steam search times out, choose **Retry search**. If the game is hard to find by name, try its store link or App ID.
- If PNG export fails on a large board, try smaller cards or save a JSON backup.

[Report a bug](https://github.com/Wallert/CStoRate/issues/new/choose) · [Development guide](DEVELOPMENT.md)
