**Scene Name:** reunion  
\*\*Scene / Trigger:\*\* Continued \- A story battle  
\*\*Cast:\*\* Brent, Path, Hawke, Orion, Pemberton, Sullivan, Lady Llew, Graham Greaves, Nick   
**Universal remember:** Each character dialogue statement has its own dialogue box, character name, and picture. Break up dialogue to keep the flow easy to read.   
**Universal remember:** Use established standard cutscene style already used throughout the game.   
**Universal remember:** Match character voice and tone as established in game and lore. 

1. Still in the cutscene   
2. Remove all the party members from the party and place Nick in the party solo. Make sure he has all of his gear, skills, and proper animations. Don’t reference any other characters.  
3. No battle banter, but this will be a very scripted fight with dialogue boxes. Make the dialogue boxes show up at the top of the screen so that they don’t conflict with the battle UI.   
4. \*\*\[Nick & Graham\]\*\* \[Fill — have them exchange a few challenges and bravado as the fight begins \]  
5. Start battle. Use the background for the Hidden Ways and continue to use Young Gray’s battle music   
6. The battle begins with Nick vs. Graham. It’s just these two, though Graham will go through several transformations in this fight.   
7. Create lots of particle glows floating up from the bottom of the screen, indicating the power of the memory whisps are activating  
8. Both Gray and Nick should have lots of glowing and particle effects around their sprites, too. Make sure it moves with their animations.   
9. When Nick attacks, he only needs to go to the middle of the screen to perform his animation.   
10. This fight is a story battle, and is meant for Nick to fail, so there’s no failstate/death.  
11. Unlike in Graham’s previous fight, he will attack this time. But make it so that Nick survives across all of the transformations that Graham is going to use in this fight.   
12. \*\*\[Nick and Graham\]\*\* \[Fill — Exchange strained battle conversation in the first few turns\] \- place this in dialogue boxes at the top.   
13. Turn 3 \- \*\*\[Graham\]\*\* \[Fill — insinuates that there’s some old friends that Nick should pay a visit to\]  
14. Then, transform his battle sprite into Eclipsed Ser Hadrin. These are his assets:   
    \- Idle sprite: eclipsed\_ser\_hadrin\_boss\_idle\_sheet  
    \- Battle animation: eclipsed\_ser\_hadrin\_boss\_attack\_sheet  
    \- Portrait: portrait\_eclipsed\_ser\_hadrin  
15. \*\*\[Eclipsed Ser Hadrin\]\*\* \[Fill — asks Nick where he went, why did he leave them after the final battle? Expresses sorrow\]  
16. \*\*\[Nick\]\*\* \[Fill — is shaken by seeing his old friend in such a dark form as Ser Hadrin was once a holy knight, responds with uncertainty and a hint of guilt\]  
17. Allow two rounds of this stage of the fight \- make sure the boss isn’t hurting Nick enough to knock his health down.   
18. Nick’s attacks start to faulter, though. Sometimes when the player chooses to attack, Nick won’t, his character sprite will shake instead and a pop-up indicates that he’s bearing too much guilt to strike.   
19. After two rounds, the sprite transforms again, this time into Exclipsed Sister Linnet. These are her assets:   
    \- Idle sprite: eclipsed\_sister\_linnet\_boss\_idle\_sheet  
    \- Battle animation: eclipsed\_sister\_linnet\_boss\_attack\_sheet  
    \- Portrait: portrait\_eclipsed\_sister\_linnet  
20. \*\*\[Eclipsed Sister Linnet\]\*\* \[Fill — also expresses sorrow that Nick abandoned them and their duty, hints that maybe if he had stayed, they could have figured a way out of the situation\]  
21. \*\*\[Nick\]\*\* \[Fill — expresses more and more guilt\]  
22. Nick’s attacks fail more, and even his wheel skill fails if you do it correctly.   
23. Allow two rounds with this transformation, then the boss transforms again.  
24. This time, the transformation is into Eclipsed Young Gray. These are his assets:   
    \- Idle sprite: eclipsed\_gray\_boss\_idle\_sheet  
    \- Battle animation: eclipsed\_gray\_boss\_attack\_sheet  
    \- Portrait: portrait\_eclipsed\_gray  
25. \*\*\[Eclipsed Graham Greaves\]\*\* \[Fill — says that Nick was once his best friend… so what happened? What was more important than their friendship, enough for Nick to leave them all behind\]  
26. \*\*\[Nick\]\*\* \[Fill — even more guilt and regret, expressing a desire to be forgiven\]  
27. Two rounds of this transformation fight, then the boss transforms for the last time.  
28. This time, it’s Eclipsed Young Nick. These are his assets:   
    \- Idle sprite: eclipsed\_nick\_boss\_idle\_sheet  
    \- Battle animation: eclipsed\_nick\_boss\_attack\_sheet  
    \- Portrait: portrait\_eclipsed\_nick  
29. \*\*\[Eclipsed Niklas Fenn\]\*\* \[“You kept walking because stopping meant admitting we failed. Look around you, old man. You just led another group straight into the dark.”\]  
30. \*\*\[Nick\]\*\* \[Fill — too filled with despair to keep fighting\]  
31. After one round in this battle, have Eclipsed Niklas Fenn strike Nick down.   
32. Change Nick’s battle sprite to a defeated sprite, asset: hurt\_kneeling\_nick\_sprite  
33. Pause for two seconds, then exit battle, going back to the Central Chamber, and replacing Nick’s standing sprite with his defeated sprite, on the floor before a glowing Graham Greaves.   
34. Make the room pulse and glow and lots of memory whisps boiling through the air.   
    