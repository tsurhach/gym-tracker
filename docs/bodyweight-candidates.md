# Missing exercises to add: owner checklist (2026-12-01)

Cross items off. Nothing here exists in data/exercises.json (258 ids and names checked; dropped as already covered: Bench/Chair Dip, Ab Wheel, Dumbbell Lunge, Split Squat).

## How to read each line

`[ ] N. English | Hebrew | muscle | BW/Machine/Cable | picture source | style`

- WG = Workout Guide, github.com/bryllim/workout-guide, files `packages/workout-guide/assets/<slug>/frame-1..3.svg`. 3 frames each. White (#fff) line art, 512x512. Recolour to #c9ced8. Same figure and style as our current pictures.
- OEA = Open Exercise Art, github.com/AlexMollard/Open-Exercise-Art, file `svg/<slug>.svg`. 1 still. Same look as ours. Its PNGs are AI-made but human-curated (see picture-sources.md).
- All slugs below were fetched live on 2026-12-01 (HTTP 200, files downloaded). "pair a+b" = which two WG frames to use.
- Check method: file size rule (a frame over 1.6x frame-1 size is a messy doubled outline, the rule used earlier), then I looked at the actual frames on a contact sheet. Only clean pairs are in Part A. A final per-picture look is still needed at build time.

---

## PART A: 2 ready-made frames, matching style (ranked, best first)

### Upper body

1. [ ] Hindu Push-Up | שכיבת סמיכה הינדית | Chest/Shoulders | BW | WG `hindu-push-up` pair 2+3 (OEA `hindu-push-up`) | same style, 3 clearly different poses
2. [ ] Knee Push-Up | שכיבת סמיכה על ברכיים | Chest | BW | WG `knee-push-up` pair 1+2 (OEA same slug) | same style
3. [ ] Typewriter Push-Up | שכיבת סמיכה מקלדת | Chest | BW | WG `typewriter-push-up` pair 1+2 (OEA same slug) | same style
4. [ ] Wall Push-Up | שכיבת סמיכה על קיר | Chest | BW | WG `wall-push-up` pair 1+3 (OEA same slug) | same style, wall drawn
5. [ ] Push-Up Shoulder Tap | שכיבת סמיכה עם נגיעה בכתף | Chest/Abs | BW | WG `push-up-shoulder-tap` pair 1+3 (OEA same slug) | same style
6. [ ] Explosive (Clap) Push-Up | שכיבת סמיכה מתפרצת | Chest | BW | WG `explosive-push-up` pair 2+3 (OEA same slug) | same style, frames fairly similar
7. [ ] Wall Handstand Push-Up | לחיצת כתפיים בעמידת ידיים על קיר | Shoulders | BW | WG `wall-handstand-push-up` pair 1+2 (OEA `wall-hspu`) | same style
8. [ ] Wall Walk | הליכה על הקיר | Shoulders | BW | WG `wall-walk` pair 1+2 (OEA same slug) | same style
9. [ ] Prone T Raise | הרמת T בשכיבה על הבטן | Shoulders (rear delts) | BW | WG `prone-t-raise` pair 1+3 (OEA same slug) | same style, shown on an incline bench
10. [ ] Prone Y Raise | הרמת Y בשכיבה על הבטן | Shoulders/Back | BW | WG `prone-y-raise` pair 1+2 (OEA same slug) | same style
11. [ ] Assisted Dip (Machine) | מקבילים בעזרת מכונה | Triceps/Chest | Machine | WG `assisted-dip` pair 1+2 (OEA `assisted-dip`, heavy 68 KB) | same style, clean machine

### Pulling

12. [ ] Neutral-Grip Pull-Up | מתח אחיזה ניטרלית | Back | BW | WG `neutral-grip-pull-up` pair 2+3 (OEA same slug) | same style
13. [ ] Negative Pull-Up | מתח שלילי (ירידה איטית) | Back | BW | WG `negative-pull-up` pair 1+3 (OEA same slug) | same style
14. [ ] Commando Pull-Up | מתח קומנדו | Back | BW | WG `commando-pull-up` pair 1+2 (OEA same slug) | same style
15. [ ] Scapular Pull-Up | מתח שכמות | Back | BW | WG `scapular-pull-up` pair 1+2 (OEA `scapular-pull`) | same style, small movement
16. [ ] Towel Pull-Up | מתח עם מגבת | Back/Forearms | BW | WG `towel-pull-up` pair 1+3 (OEA same slug) | same style
17. [ ] Towel Row | חתירה עם מגבת | Back | BW | WG `towel-row` pair 1+2 (OEA same slug) | same style

### Legs and glutes

18. [ ] Forward Lunge | פסיעה קדימה | Quads | BW | WG `forward-lunge` pair 1+2 (OEA same slug) | same style, very clean
19. [ ] Reverse Lunge | פסיעה אחורה | Quads | BW | WG `reverse-lunge` pair 2+3 (OEA same slug) | same style, figure drawn small
20. [ ] Front-Foot-Elevated Split Squat | סקוואט מפוצל עם רגל קדמית מוגבהת | Quads | BW | WG `front-foot-elevated-split-squat` pair 1+2 (OEA same slug) | same style
21. [ ] Step-Up (bodyweight) | עלייה על ספסל | Quads | BW | WG `step-up` pair 1+2 (no OEA) | same style, figure small
22. [ ] Cossack Squat | סקוואט קוזק | Quads/Glutes | BW | WG `cossack-squat` pair 1+2 (OEA same slug) | same style
23. [ ] Sissy Squat | סקוואט סיסי | Quads | BW | WG `sissy-squat` pair 1+2 (OEA same slug) | same style
24. [ ] Shrimp Squat | סקוואט שרימפ | Quads | BW | WG `shrimp-squat` pair 1+2 (OEA same slug) | same style, shows a pole
25. [ ] Single-Leg Box Squat | סקוואט רגל אחת לקופסה | Quads/Glutes | BW | WG `single-leg-box-squat` pair 1+3 (OEA same slug) | same style
26. [ ] Deficit Reverse Lunge | פסיעה אחורה מוגבהת | Quads/Glutes | BW | WG `deficit-reverse-lunge` pair 1+2 (OEA same slug) | same style
27. [ ] Glute Bridge March | גשר ישבן עם צעידה | Glutes | BW | WG `glute-bridge-march` pair 1+3 (OEA same slug) | same style
28. [ ] Donkey Kick | בעיטת חמור | Glutes | BW | WG `donkey-kick` pair 1+2 (OEA same slug) | same style
29. [ ] Fire Hydrant | הידרנט (הרמת ברך הצידה) | Glutes | BW | WG `fire-hydrant` pair 1+2 (OEA same slug) | same style
30. [ ] Clamshell | צדפה | Glutes | BW (band drawn) | WG `clamshell` pair 2+3 (OEA same slug) | same style
31. [ ] Side-Lying Hip Abduction | הרחקת ירך בשכיבה על הצד | Glutes | BW | WG `side-lying-hip-abduction` pair 1+3 (OEA same slug) | same style
32. [ ] Side-Lying Leg Raise | הרמת רגל בשכיבה על הצד | Glutes/Abductors | BW | WG `side-lying-leg-raise` pair 1+3 (OEA same slug) | same style
33. [ ] Towel Hamstring Curl | כיפוף ירך אחורית עם מגבת | Hamstrings | BW | WG `towel-hamstring-curl` pair 1+3 (OEA same slug) | same style, towel drawn
34. [ ] Lying Hamstring Walkout | הליכה החוצה בשכיבה (ירך אחורית) | Hamstrings | BW | WG `lying-hamstring-walkout` pair 1+2 (OEA same slug) | same style, shows straps

### Core and conditioning

35. [ ] Plank Shoulder Tap | פלאנק עם נגיעה בכתף | Abs | BW | WG `plank-shoulder-tap` pair 1+2 (OEA same slug) | same style
36. [ ] Side Plank Hip Dip | פלאנק צד עם הורדת אגן | Abs (obliques) | BW | WG `side-plank-hip-dip` pair 1+2 (OEA same slug) | same style
37. [ ] Heel Taps | נגיעה בעקבים | Abs (obliques) | BW | WG `heel-tap` pair 1+2 (no OEA) | same style
38. [ ] Hollow Rock | נדנוד חלול | Abs | BW | WG `hollow-rock` pair 2+3 (OEA same slug) | same style
39. [ ] Seated Knee Tuck | הבאת ברכיים בישיבה | Abs | BW | WG `seated-knee-tuck` pair 1+2 (OEA same slug) | same style, shows a bench frame
40. [ ] Dragon Flag | דגל דרקון | Abs | BW | WG `dragon-flag` pair 1+2 (OEA same slug) | same style, shows a bench
41. [ ] Copenhagen Plank | פלאנק קופנהגן | Abs/Adductors | BW | WG `copenhagen-plank` pair 1+2 (OEA same slug) | same style, frames close
42. [ ] Burpee | בורפי | Full body (Quads) | BW | WG `burpee` pair 1+3 (1+2 also clean) (OEA `burpee`) | same style, 3 clear poses
43. [ ] Half Burpee | חצי בורפי | Full body | BW | WG `half-burpee` pair 1+2 (no OEA) | same style
44. [ ] Bear Crawl | זחילת דוב | Full body/Shoulders | BW | WG `bear-crawl` pair 2+3 (OEA same slug) | same style
45. [ ] Inchworm | תולעת (הליכת ידיים) | Full body/Abs | BW | WG `inchworm` pair 1+2 (OEA same slug) | same style
46. [ ] Sprawl | ספראול | Full body | BW | WG `sprawl` pair 1+2 (OEA same slug) | same style
47. [ ] Crab Walk | הליכת סרטן | Triceps/Glutes | BW | WG `crab-walk` pair 1+2 (OEA same slug) | same style

### Machine / cable / bar gear (WG clean pair)

48. [ ] Cable Standing Hip Adduction | הצמדת ירך בכבל בעמידה | Glutes/Adductors | Cable | WG `cable-standing-hip-adduction` pair 1+3 (OEA same slug) | same style, cable stack drawn
49. [ ] Smith Machine Split Squat | סקוואט מפוצל במכונת סמית | Quads | Machine | WG `smith-machine-split-squat` pair 1+2 (OEA same slug) | same style
50. [ ] Smith Machine Reverse Lunge | פסיעה אחורה במכונת סמית | Quads | Machine | WG `smith-machine-reverse-lunge` pair 1+3 (OEA same slug) | same style
51. [ ] Landmine Squat | סקוואט לנדמיין | Quads | Machine/bar | WG `landmine-squat` pair 1+2 (OEA same slug) | same style
52. [ ] Landmine Romanian Deadlift | דדליפט רומני לנדמיין | Hamstrings | Machine/bar | WG `landmine-romanian-deadlift` pair 1+2 (OEA same slug) | same style

---

## PART B: 1 ready-made frame only (OEA still, same style; WG missing or messy)

Shown as a single still (images:1), like our other OEA pictures.

53. [ ] Archer Push-Up | שכיבת סמיכה קשת | Chest | BW | OEA `archer-push-up` (WG messy)
54. [ ] Weighted Push-Up | שכיבת סמיכה עם משקל | Chest | BW | OEA `weighted-push-up`
55. [ ] Freestanding Handstand Push-Up | לחיצת כתפיים בעמידת ידיים חופשית | Shoulders | BW | OEA `handstand-push-up`
56. [ ] Scapular Push-Up | שכיבת סמיכה שכמות | Chest/Back | BW | OEA `scapular-push-up`
57. [ ] 90-Degree Push-Up | שכיבת סמיכה 90 מעלות | Shoulders/Chest | BW | OEA `90-degree-push-up`
58. [ ] One-Arm Push-Up | שכיבת סמיכה ביד אחת | Chest | BW | OEA `one-arm-push-up`
59. [ ] Muscle-Up | מאסל-אפ | Back | BW | OEA `muscle-up`
60. [ ] Ring Row | חתירה בטבעות | Back | BW | OEA `ring-row`
61. [ ] Ring Dip | מקבילים בטבעות | Triceps/Chest | BW | OEA `ring-dip`
62. [ ] L-Sit Pull-Up | מתח עם L-sit | Back/Abs | BW | OEA `l-sit-pull-up` (WG messy)
63. [ ] Reverse Snow Angel | מלאך שלג הפוך | Back/Shoulders | BW | OEA `reverse-snow-angel` (WG messy)
64. [ ] Jumping Jack | קפיצות פיסוק | Full body | BW | OEA `jumping-jack` (WG messy)
65. [ ] High Knees | ריצה במקום עם ברכיים גבוהות | Full body | BW | OEA `high-knees` (WG messy)
66. [ ] Plank Jack | פלאנק עם קפיצת פיסוק | Abs | BW | OEA `plank-jack` (WG messy)
67. [ ] Bear Plank | פלאנק דוב | Abs | BW | OEA `bear-plank` (WG messy)
68. [ ] Frog Pump | משאבת צפרדע | Glutes | BW | OEA `frog-pump` (WG messy)
69. [ ] Hamstring Bridge | גשר לירך אחורית | Hamstrings | BW | OEA `hamstring-bridge`
70. [ ] Decline Crunch | כפיפת בטן בשיפוע | Abs | BW | OEA `decline-crunch`
71. [ ] Hanging Oblique Knee Raise | הרמת ברכיים לצד בתליה | Abs | BW | OEA `hanging-oblique-knee-raises`
72. [ ] Flat Bench Leg Raise | הרמת רגליים על ספסל | Abs | BW | OEA `flat-bench-leg-raise`
73. [ ] V-Sit | ישיבת V | Abs | BW | OEA `v-sit`
74. [ ] Stability Ball Back Extension | זקיפת גב על כדור | Back | BW/ball | OEA `stability-ball-back-extension`
75. [ ] Belt Squat | סקוואט חגורה | Quads | Machine | OEA `belt-squat` (WG messy)
76. [ ] Smith Machine Bulgarian Split Squat | סקוואט בולגרי בסמית | Quads | Machine | OEA `smith-machine-bulgarian-split-squat` (WG messy)
77. [ ] Smith Machine Deadlift | דדליפט בסמית | Hamstrings/Back | Machine | OEA `smith-machine-deadlift`
78. [ ] Smith Machine Row | חתירה בסמית | Back | Machine | OEA `smith-machine-row` (58 KB, check)
79. [ ] Smith Machine Close-Grip Bench Press | לחיצת חזה אחיזה צרה בסמית | Triceps | Machine | OEA `smith-machine-close-grip-bench-press`
80. [ ] Smith Machine Hack Squat | האק סקוואט בסמית | Quads | Machine | OEA `smith-machine-hack-squat`
81. [ ] Smith Machine Upright Row | משיכה לסנטר בסמית | Shoulders | Machine | OEA `smith-machine-upright-row`
82. [ ] Smith Machine Good Morning | בוקר טוב בסמית | Hamstrings | Machine | OEA `smith-machine-good-morning`
83. [ ] Cable Preacher Curl | כפיפת מרפק בכבל על ספסל פרדיקטור | Biceps | Cable | OEA `cable-preacher-curl`
84. [ ] High Cable Curl | כפיפת מרפק בכבל גבוה | Biceps | Cable | OEA `high-cable-curl`
85. [ ] Incline Cable Triceps Extension | יישור מרפק בכבל על ספסל נטוי | Triceps | Cable | OEA `incline-cable-triceps-extension`
86. [ ] Kneeling Cable Triceps Extension | יישור מרפק בכבל בכריעה | Triceps | Cable | OEA `kneeling-cable-triceps-extension` (44 KB, check)
87. [ ] Bent-Over Cable Lateral Raise | הרמה צידית בכבל בהטיה | Shoulders (rear) | Cable | OEA `bent-over-cable-lateral-raise`
88. [ ] Seated Cable Rear Lateral Raise | הרמה אחורית בכבל בישיבה | Shoulders (rear) | Cable | OEA `seated-cable-rear-lateral-raise`

---

## PART C: NO ready picture (do not add yet)

- C1. [ ] Chair Dip | מקבילים על כיסא: same as the existing "Bench Dips". Add as a search alias, no new picture.
- C2. [ ] V-Bar Overhead Triceps Extension | יישור מרפק מעל הראש בידית V: no V-bar picture in WG or OEA. The rope version is already in the app (borrow its picture, label the variant).
- C3. [ ] Machine Pulldown names: already `lat-pulldown-machine`. Alias fix only (see debug-pictures-swap.md section 4).
- C4. [ ] Squat Thrust / Skater Hop / Seal Jack (cardio): WG only (squat-thrust 1+3 and skater-hop 1+3 clean, seal-jack messy), no OEA backup. Near-duplicates of Burpee and Jumping Jack, skipped on purpose.
- C5. [ ] Skater Squat | סקוואט החלקה: WG `skater-squat` frames look almost identical (barely moves). OEA `skater-squat` still exists, so it can go to Part B if wanted.

---

## 3 best samples to build first

1. Hindu Push-Up (WG `hindu-push-up` frames 2+3): upper body, 3 very different poses, biggest visual payoff.
2. Forward Lunge (WG `forward-lunge` frames 1+2): lower body, cleanest and most common bodyweight move.
3. Assisted Dip, machine (WG `assisted-dip` frames 1+2): proves the machine-with-seat style matches too.

## Notes

- Counts: Part A 52 (2 frames), Part B 36 (1 still), Part C 5.
- Earlier experience: about 25-30 % of WG sets fell back to 1 OEA still after a closer look. The size rule already moved the messy ones to Part B, but expect a few more Part A items to drop at build time.
- Each added exercise still needs: Hebrew name and howto (exercises.he.json), swap tags, muscle + equipment, howto text. Credits already cover WG and OEA.
- A local http.server (port 8765, serving C:\Users\PC\AppData\Local\Temp\cand) was left running; downloaded SVGs are only in that folder. No repo file was changed.
