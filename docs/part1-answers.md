# Part 1: Written questions

> Please answer in your own words, referring to a real project or situation where you can.
> Short, specific answers are better than long, general ones (about 3 to 6 sentences each).

## 1. Describe a time the requirements were unclear. What did you do?

At PlatformA Solution, my CEO asked me to make our fintech project "bank-level secure" because it was going to integrate with a partner bank's systems. Nobody had defined what that meant, so I didn't start coding. First I asked why the requirement had come up and what the bank would likely check before go-live. Then I turned "bank-level" into two measurable baselines: the OWASP Top 10 for the web app and the OWASP API Security Top 10 for the integration endpoints. We fixed the gaps we found against both lists, and we prepared for what the bank would probably require on the integration side, such as connecting over a VPN, before they asked. The vague request became a checklist we could test against, and the project passed the bank's POC and moved on to UAT.

## 2. Tell us about a time AI-generated code was wrong or risky. How did you catch it and what did you do?

On a React Native sales app at PlatformA, Android worked but iOS crashed at launch, so I used Claude Code to audit the iOS native setup. It fixed the Firebase crash and told me our invite deep link (the custom URL scheme) already worked on iOS. That was wrong: `AppDelegate.swift` never passed incoming URLs to React Native, so the link opened the app but the invite code never reached the JavaScript side. It came out because I didn't accept "build succeeded" as done: I had it fix the remaining iOS gaps, then run the app on the simulator and open a real invite link. It added the two missing URL handlers, and the test link then opened the Register screen with the code filled in. Since then I treat "it works" from an AI as a claim to check on the real platform, not a result.

## 3. What is the fastest you have shipped something real? What did you choose to skip or defer to get there?




## 4. How do you keep quality high when AI makes it easy to produce a lot of code quickly?




## Links

> Please also include links to your GitHub, portfolio, or anything you have shipped that you are
> proud of. If your work is private, briefly describe what you built and your role.



