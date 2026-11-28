# Seconds — return to what matters

![The Seconds banner above the prompt in Claude Code: the slogan, a question card, and your own focus in bold](screenshot.png)

A mod for Claude Code. It puts a small banner above the prompt with the focus you chose in your own words, and a card with a question that changes with every message. When a long answer is ready, it calls you back to your focus.

Every time you wait for an answer, your attention is up for grabs. Seconds turns that gap into a small moment of choosing your direction again.

This is an early test version. Mods are an early-access part of Claude Code, so you need a recent version of Claude Code, and an update can break the mod until it is adjusted.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install seconds --marketplace NeuroCanvas/seconds
```

Answer `y` to add the marketplace, then press Enter to choose the user scope.

From a shell:

```
claude plugin install seconds --marketplace NeuroCanvas/seconds
```

In the desktop app: click + next to the prompt box, then Plugins, Add marketplace with `NeuroCanvas/seconds`, then Add plugin.

## Use

- **Set your focus:** press *set your focus* in the banner, or type `/direction` followed by one sentence. A direction ("Build a calm business that runs without me") or who you want to be works better than a task.
- **Cards:** behind the slogan you see a question. It changes each time you send a message.
- **Settings:** press *settings* to switch cards on or off, rewrite them, add your own, and read the guide. `/seconds settings` does the same.
- **Call back:** after a wait of 20 seconds or longer you get a notification naming your focus.
- **Check in:** `/seconds` shows how quickly you came back after waiting, per day.

<p>
  <img src="cards.png" width="380" alt="The Your cards tab: each question card with on, edit and remove">
  <img src="guide.png" width="380" alt="The Guide tab: why Seconds exists, how it works, and how to get the most out of it">
</p>

## Privacy

Seconds keeps your focus, your cards and the wait times on your own computer. It does not read your prompts or Claude's answers, and it sends nothing anywhere.

## Feedback

After a week of use, three things are worth knowing:

- Do you still read your own sentence after a few days, or has it become wallpaper?
- Does it bring you back to what you were doing, or does it feel like an interruption?
- What is missing, and what could go?

## Who made this

Seconds is made by Max at Neuro Canvas. I help businesses work calmly and clearly with AI and Notion. Curious what that could look like for you? [neurocanvas.ai](https://neurocanvas.ai)
