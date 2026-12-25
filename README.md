<p align="center">
  <a href="https://dambeepbeep.github.io/notebook/"><img src="docs/banner.png" alt="Notebook: three phone screens showing the daily page, the monthly goal grid and the sleep graph" width="100%"></a>
</p>

<h3 align="center"><a href="https://dambeepbeep.github.io/notebook/">Open Notebook</a></h3>

<p align="center">
  A bullet journal, workout planner, du'a collection and diary in one small app.<br>
  No account, no ads, no tracking. What you write stays on your device.
</p>

---

## What's inside

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/today.png" alt="Today page with a highlight, goals to cross off and sleep times" width="240"></td>
    <td align="center" width="33%"><img src="docs/goals.png" alt="Monthly grid with an X for every goal reached" width="240"></td>
    <td align="center" width="33%"><img src="docs/sleep.png" alt="Sleep graph joining bedtimes and wake times across the month" width="240"></td>
  </tr>
  <tr>
    <td valign="top"><b>Today</b><br>One line about your day, your goals, and when you slept.</td>
    <td valign="top"><b>Month</b><br>Every highlight and every X, laid out like a paper journal.</td>
    <td valign="top"><b>Sleep graph</b><br>Follow the dots to see your schedule drift. Tap a night for its times.</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/workout.png" alt="Weekly workout plan with sets and reps" width="240"></td>
    <td align="center"><img src="docs/dua.png" alt="Saved du'as with large Arabic text" width="240"></td>
    <td valign="middle" rowspan="2"><b>Diary</b><br>Longer entries that save as you type, with search.<br><br><b>Backup</b><br>Save everything to one file and restore it whenever you need to.</td>
  </tr>
  <tr>
    <td valign="top"><b>Workout</b><br>Plan each weekday once and it repeats every week. Past weeks keep what you did.</td>
    <td valign="top"><b>Du'a</b><br>Paste a du'a, give it a title, and stop hunting through screenshots.</td>
  </tr>
</table>

## Try it

Open **[dambeepbeep.github.io/notebook](https://dambeepbeep.github.io/notebook/)**, then install it:

| Device | How to install |
|---|---|
| **iPhone or iPad** | In Safari, tap **Share**, then **Add to Home Screen** |
| **Android** | In Chrome, open the **⋮** menu, then **Add to Home screen** |
| **Computer** | In Chrome or Edge, use the install icon in the address bar |

You start with your own blank notebook. After the first visit, it opens without internet.

> [!IMPORTANT]
> On iPhone, install it **before** you write anything, and always open it from the new icon. Safari and the installed app keep separate notes.

## Your data

- Entries are saved in your browser's storage on your device. The app has no server to send them to.
- They don't sync between devices.
- Deleting the app or clearing its website data deletes your entries, so use **Back up** on the Today page.
- Backup files aren't encrypted. Keep them somewhere private.

## Run your own copy

It's plain HTML, CSS and JavaScript, with nothing to install or build.

```bash
git clone https://github.com/dambeepbeep/notebook.git
cd notebook
python -m http.server 8000
```

Then open `http://localhost:8000`. To put your own version online, fork the repo and turn on GitHub Pages for the `main` branch.

<details>
<summary><b>What each file does</b></summary>

| File | Purpose |
|---|---|
| `index.html` | The page shell |
| `styles.css` | The dotted paper look |
| `js/app.js` | Screens, taps and typing |
| `js/logic.js` | Dates, sleep, goals, workouts and backup rules |
| `js/store.js` | Saving to the device |
| `sw.js` | Makes it work offline |

If you change any app file, raise the version number in `sw.js` so installed copies pick up the update.

</details>
