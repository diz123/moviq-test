# Part 1: Written questions

> Please answer in your own words, referring to a real project or situation where you can.
> Short, specific answers are better than long, general ones (about 3 to 6 sentences each).

## 1. Describe a time the requirements were unclear. What did you do?

At PlatformA Solution our CEO asked me to make our fintech project "bank-level secure", because we were going to integrate with a partner bank. Nobody had defined what that means. Before writing code I asked why this came up and what the bank would check before go-live. Then I used two standards as the baseline: OWASP Top 10 for the web app and OWASP API Security Top 10 for the integration APIs. We fixed the gaps we found, and also prepared things the bank would likely require on the integration side, for example VPN connection, before they asked. The project passed the bank's POC and went to UAT.

## 2. Tell us about a time AI-generated code was wrong or risky. How did you catch it and what did you do?

Our React Native sales app at PlatformA worked on Android but crashed on iOS at launch. I used Claude Code to audit the iOS native setup. It fixed the Firebase crash and said the invite deep link (custom URL scheme) was already working on iOS, but this was wrong: AppDelegate.swift did not pass incoming URLs to React Native, so the link opened the app but the invite code was lost. I did not accept "build succeeded" as done. I asked it to fix the remaining iOS issues, run the app on the simulator and open a real invite link, and that is when the problem showed up. It added the two missing URL handlers, and after that the link opened the Register screen with the code filled in.

## 3. What is the fastest you have shipped something real? What did you choose to skip or defer to get there?

A loan simulator for car loans, built and deployed in about 2.5 days in April 2026. Our team had meetings coming with bank sales and dealer sales, and both sides had trouble explaining loan packages to customers and comparing them. The user enters 3 of 4 values (income, car price, down payment, monthly payment) and the tool calculates the last one for 4 bank products; there is also an AI chat that fills the form. To make the date I skipped automated tests, login, and hosting our own model, and left Zalo/WhatsApp integration for later. What I kept was the loan calculation: bank rates in one place only, and every number from the AI validated before it goes into the form. Real sales staff tested it in UAT. Without tests I spent the last day doing hotfixes in production, mostly prompt and parsing issues with Vietnamese money formats like "30tr".

## 4. How do you keep quality high when AI makes it easy to produce a lot of code quickly?

I built my own dev kit for Claude Code so the AI follows my workflow. First we agree a spec with concrete examples. The AI writes failing tests, I approve them, and they are locked so the AI cannot edit them later to make them pass. The kit does not let it mark work as done while tests, lint or security scans fail, and it blocks things like skipping git hooks, force push, merging its own PR or touching production data. For changes on payments, state or permissions there is a deeper review by a separate agent; small UI changes go faster. Mistakes from the AI are logged, and when one repeats across projects I add a rule to the kit.

## Links

My work is private. At PlatformA Solution, a startup that sits between banks and car dealers, I'm the Tech Lead / Solution Architect:
- **Car-loan platform:** connects dealers with a partner bank. It has a React Native sales app, web and ops portals, ID document capture with a secure vault, an audit trail, and mTLS to the bank. I led the architecture and built most of it. It passed the bank's POC and is now in UAT.
- **Loan AI Simulator:** a tool that helps bank and dealer sales staff understand and compare loan packages. You enter 3 of 4 values, it works out the 4th, and an AI chat fills in the form for you. I built it in about 2.5 days, and real salespeople used it in UAT.

Before that, I was a Full-stack Developer at Brilliant Tech, working on **QuitSmoker**, which connects patients who want to quit smoking with clinics and syncs their data to US and Canadian health systems. Patients get a breath analyzer that pairs with a React Native app and sends readings to their doctor, who tracks progress and sends appointments or Q&A check-ins.
