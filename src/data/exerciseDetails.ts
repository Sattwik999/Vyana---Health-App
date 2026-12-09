/**
 * How to do each exercise in the picker (steps and tips, written for Vyana), and the drawings
 * shown with them.
 */
import { EXERCISE_FIGURES, type FigurePair } from './exerciseFigures';
import { EXERCISE_POSES, type ExercisePoses } from './exerciseImages';

export type ExerciseDetail = {
  instructions: string[];
  tips: string[];
};

const normalizeName = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const posesByName = new Map(
  Object.entries(EXERCISE_POSES).map(([name, poses]) => [normalizeName(name), poses]),
);

/**
 * Start and end drawings for an exercise, bundled in the app. Null when there is no drawing
 * that shows this exercise; callers show the muscle-group icon instead.
 */
export function getExercisePoses(name: string): ExercisePoses | null {
  return posesByName.get(normalizeName(name)) ?? null;
}

const figuresByName = new Map(
  Object.entries(EXERCISE_FIGURES).map(([name, figure]) => [normalizeName(name), figure]),
);

/** Vyana's own figure drawing, for exercises without a drawing. Null when there is neither. */
export function getExerciseFigure(name: string): FigurePair | null {
  return getExercisePoses(name) ? null : figuresByName.get(normalizeName(name)) ?? null;
}

const guide = (instructions: string[], tips: string[]): ExerciseDetail => ({ instructions, tips });

// Keyed by the exercise names in src/utils/exerciseCatalog.ts.
const exerciseDetailMap: Record<string, ExerciseDetail> = {
  // ── Chest ──
  "Barbell Bench Press": guide(
    [
      "Lie on a flat bench with your eyes under the bar and your feet flat on the floor.",
      "Grip the bar slightly wider than your shoulders, pull your shoulder blades together and lift the bar off the rack.",
      "Lower it under control to the middle of your chest, elbows about 45° from your body.",
      "Press it back up until your arms are straight, keeping your shoulders down on the bench.",
    ],
    ["Use a spotter or safety bars when you go heavy.", "Keep your hips on the bench and your wrists stacked over your elbows."],
  ),
  "Incline Dumbbell Bench Press": guide(
    [
      "Set the bench to about 30–45° and sit back with a dumbbell resting on each thigh.",
      "Lift the dumbbells to shoulder level as you lie back, palms facing forward.",
      "Press them up and slightly together until your arms are straight above your upper chest.",
      "Lower them slowly until your elbows are just below the bench, then press again.",
    ],
    ["A lower incline keeps more of the work on your chest instead of your shoulders.", "Don't knock the dumbbells together at the top; keep your chest working."],
  ),
  "Pec Deck": guide(
    [
      "Adjust the seat so the handles are at chest height, and sit with your back flat against the pad.",
      "Hold the handles with a slight bend in your elbows.",
      "Sweep the handles toward each other until they meet in front of your chest, squeezing your chest.",
      "Let them open slowly until you feel a stretch across your chest, then repeat.",
    ],
    ["Keep the same bend in your elbows the whole time; this is a fly, not a press.", "Don't let the weight pull your arms further back than feels comfortable for your shoulders."],
  ),
  "Cable Crossover": guide(
    [
      "Set both pulleys high, take a handle in each hand and step forward into a split stance.",
      "Lean forward a little with your arms out to the sides and a soft bend in your elbows.",
      "Pull the handles down and together in front of your lower chest, squeezing your chest.",
      "Let them return slowly along the same arc until your hands are level with your shoulders.",
    ],
    ["Changing the pulley height changes the angle: low pulleys work the upper chest more.", "Move only at your shoulders; keep your elbow angle fixed."],
  ),
  "Incline Barbell Bench Press": guide(
    [
      "Set the bench to about 30–45° and lie back with your eyes under the bar.",
      "Grip slightly wider than your shoulders, pull your shoulder blades back and lift the bar off the rack.",
      "Lower it under control to your upper chest, just below your collarbones.",
      "Press it back up until your arms are straight over your shoulders.",
    ],
    ["Use a spotter or safety bars for heavy sets.", "Keep your lower back on the bench and your feet planted."],
  ),
  "Dumbbell Bench Press": guide(
    [
      "Sit on a flat bench with a dumbbell on each thigh, then lie back and bring them to the sides of your chest.",
      "Hold them with palms facing forward, elbows about 45° from your body.",
      "Press the dumbbells up until your arms are straight over your chest.",
      "Lower them slowly to chest level, then press again.",
    ],
    ["Each arm works on its own, so dumbbells show up any difference between sides.", "When you finish, bring the dumbbells to your chest and sit up with them instead of dropping them to the sides."],
  ),
  "Dumbbell Fly": guide(
    [
      "Lie on a flat bench holding dumbbells above your chest, palms facing each other, elbows slightly bent.",
      "Open your arms out to the sides in a wide arc until you feel a stretch across your chest.",
      "Keep the bend in your elbows the same as you move.",
      "Bring the dumbbells back up along the same arc until they meet above your chest.",
    ],
    ["Use lighter weights than for pressing; the long arm position is hard on the shoulders.", "Stop lowering at about chest level instead of letting your arms drop below the bench."],
  ),
  "Incline Dumbbell Fly": guide(
    [
      "Set the bench to about 30° and lie back with dumbbells above your upper chest, palms facing each other.",
      "With a slight bend in your elbows, lower the dumbbells out to the sides in a wide arc.",
      "Stop when you feel a stretch across your upper chest.",
      "Bring them back up along the same arc and squeeze at the top.",
    ],
    ["Keep the weight moderate and the movement slow.", "Keep your shoulder blades pulled back to protect your shoulders."],
  ),
  "Chest Press Machine": guide(
    [
      "Adjust the seat so the handles line up with the middle of your chest.",
      "Sit with your back flat against the pad and grip the handles.",
      "Press the handles forward until your arms are straight, without snapping your elbows locked.",
      "Return slowly until you feel a stretch in your chest, then press again.",
    ],
    ["Keep your shoulders down and back instead of shrugging them up.", "Useful for learning to press, or for heavy sets without a spotter."],
  ),
  "Barbell Declined Bench Press": guide(
    [
      "Hook your legs under the pads of a decline bench and lie back with your eyes under the bar.",
      "Grip slightly wider than your shoulders and lift the bar off the rack with straight arms.",
      "Lower it under control to your lower chest.",
      "Press it back up until your arms are straight.",
    ],
    ["Always use a spotter; the decline makes it hard to rack the bar by yourself.", "Don't bounce the bar off your chest."],
  ),
  "Dumbbell Declined Bench Press": guide(
    [
      "Secure your legs on a decline bench and lie back holding dumbbells at the sides of your lower chest.",
      "Press the dumbbells up until your arms are straight over your lower chest.",
      "Lower them slowly back to chest level.",
      "Keep your shoulder blades pulled back as you repeat.",
    ],
    ["Have someone hand you the dumbbells, or hold them on your thighs as you lie back.", "Keep the weights over your chest, not drifting toward your face."],
  ),
  "Push Ups": guide(
    [
      "Put your hands on the floor slightly wider than your shoulders and step your feet back so your body is in a straight line.",
      "Tighten your stomach and glutes so your hips don't sag or rise.",
      "Lower your chest toward the floor, elbows about 45° from your body.",
      "Push the floor away until your arms are straight again.",
    ],
    ["Too hard? Put your hands on a bench, or do them on your knees.", "Too easy? Raise your feet, lower more slowly or pause at the bottom."],
  ),

  // ── Shoulders ──
  "Dumbbell Shoulder Press": guide(
    [
      "Sit or stand tall holding dumbbells at shoulder height, palms facing forward.",
      "Tighten your stomach so your lower back doesn't arch.",
      "Press the dumbbells overhead until your arms are straight, bringing them slightly together.",
      "Lower them slowly back to shoulder height.",
    ],
    ["A bench with a back rest helps stop your back from arching.", "Keep your wrists stacked over your elbows."],
  ),
  "Dumbbell Lateral Raise": guide(
    [
      "Stand holding light dumbbells at your sides, palms facing in, elbows slightly bent.",
      "Raise your arms out to the sides until they're level with your shoulders.",
      "Pause briefly, then lower them slowly.",
      "Keep your body still; don't swing to get the weight up.",
    ],
    ["Lead with your elbows and think of pushing the weights out, not up.", "Light weights with good form work better than heavy ones with momentum."],
  ),
  "Dumbbell Front Raise": guide(
    [
      "Stand with a dumbbell in each hand resting against the front of your thighs, palms toward you.",
      "With a slight bend in your elbows, raise both arms in front of you to shoulder height.",
      "Pause, then lower them slowly to your thighs.",
      "Keep your body upright throughout.",
    ],
    ["If you have to lean back to lift, the weight is too heavy.", "Raising to shoulder height is enough; going higher adds little."],
  ),
  "High Cable Rear Delt Fly": guide(
    [
      "Set two pulleys at about head height and cross the cables: left cable in your right hand, right cable in your left.",
      "Step back until the cables are tight, arms straight out in front at shoulder height.",
      "Pull your hands out to the sides in a wide arc until your arms are in line with your body.",
      "Let them return slowly to the start.",
    ],
    ["Keep your elbows soft and fixed; the movement comes from your shoulders.", "Use a light weight so the back of your shoulders does the work, not your upper back."],
  ),
  "Smith Machine Shoulder Press": guide(
    [
      "Set an upright bench under the Smith machine so the bar comes down just in front of your face.",
      "Grip the bar slightly wider than your shoulders and unhook it.",
      "Lower it under control to about chin level.",
      "Press it back up until your arms are straight.",
    ],
    ["Set the safety stops just above your shoulders.", "Keep your back against the pad and your feet flat."],
  ),
  "Barbell Upright Row": guide(
    [
      "Stand holding a barbell in front of your thighs with an overhand grip, hands shoulder-width apart or a little wider.",
      "Pull the bar up close to your body, leading with your elbows.",
      "Stop when your elbows reach shoulder height.",
      "Lower the bar slowly back to your thighs.",
    ],
    ["A wider grip is easier on the shoulders than a narrow one.", "Skip this exercise if lifting your elbows high pinches your shoulders."],
  ),
  "Bent-Over Lateral Raise": guide(
    [
      "Hold dumbbells and lean forward from your hips until your body is almost parallel to the floor, back flat.",
      "Let the dumbbells hang below your chest, palms facing each other, elbows slightly bent.",
      "Raise them out to the sides until your arms are level with your back.",
      "Lower slowly and repeat.",
    ],
    ["Rest your forehead on an incline bench if your lower back tires.", "Use light weights and keep your body still."],
  ),
  "Cable One-Arm Lateral Raise": guide(
    [
      "Set a pulley at the lowest position and stand side-on to it, holding the handle in the hand farther from the machine.",
      "Start with the handle in front of your hips, elbow slightly bent.",
      "Lift your arm sideways to shoulder height.",
      "Lower slowly, finish your reps and switch sides.",
    ],
    ["The cable keeps your shoulder working even at the bottom.", "Hold the machine with your free hand to keep your body still."],
  ),
  "Dumbbell Push Press": guide(
    [
      "Stand with feet hip-width apart, holding dumbbells at shoulder height.",
      "Dip slightly by bending your knees, keeping your body upright.",
      "Drive up hard with your legs and use that push to press the dumbbells overhead.",
      "Lower them under control back to your shoulders.",
    ],
    ["The dip is short and quick, like the start of a jump, not a squat.", "Finish with straight arms and your biceps near your ears."],
  ),
  "Barbell Push Press": guide(
    [
      "Stand with the bar resting on the front of your shoulders, hands just outside shoulder width.",
      "Dip a few centimetres by bending your knees, keeping your chest up and heels down.",
      "Drive through your legs and press the bar overhead in one movement until your arms are straight.",
      "Lower the bar to your shoulders, bending your knees slightly to absorb it.",
    ],
    ["Move your head back slightly so the bar can travel straight up.", "You can lift more than with a strict press, so add weight gradually."],
  ),
  "Single-Arm Cable Front Raise": guide(
    [
      "Set a pulley at the lowest position and stand with your back to it, holding the handle beside your thigh with the cable between your legs.",
      "Keeping your elbow slightly bent, raise your arm in front of you to shoulder height.",
      "Pause, then lower slowly.",
      "Finish your reps, then switch arms.",
    ],
    ["Keep your body upright; don't lean back.", "Use a light weight and a slow pace."],
  ),
  "Barbell Front Raise": guide(
    [
      "Stand holding a barbell in front of your thighs with an overhand, shoulder-width grip.",
      "Keeping your arms nearly straight, raise the bar in front of you to shoulder height.",
      "Pause briefly, then lower it slowly to your thighs.",
      "Keep your back straight and your stomach tight.",
    ],
    ["Use a light bar or a weight plate; pressing already works the front of the shoulders a lot.", "Don't swing your hips to start the lift."],
  ),
  "Seated Barbell Shoulder Press": guide(
    [
      "Sit on an upright bench with the bar racked in front of you, just above shoulder height.",
      "Grip slightly wider than your shoulders, lift the bar off and hold it at the top of your chest.",
      "Press it overhead until your arms are straight, moving your head back slightly as it passes your face.",
      "Lower it under control to the top of your chest.",
    ],
    ["Keep your back against the pad.", "Use safety pins or a spotter when going heavy."],
  ),
  "Seated Behind the Neck Barbell Shoulder Press": guide(
    [
      "Sit upright on a bench with the bar racked behind you at shoulder height.",
      "Take a grip wider than your shoulders and lift the bar onto your upper back.",
      "Press it straight up until your arms are straight.",
      "Lower it slowly, only as far as feels comfortable, around ear level.",
    ],
    ["Only do this if your shoulders move freely; otherwise press in front of your face.", "Use a light weight and never force the bar down behind your neck."],
  ),
  "Standing Barbell Shoulder Press": guide(
    [
      "Stand with feet hip-width apart and the bar on the front of your shoulders, hands just outside shoulder width.",
      "Tighten your stomach and squeeze your glutes so your lower back doesn't arch.",
      "Press the bar straight up, moving your head back slightly, until your arms are straight overhead.",
      "Lower it under control back to your shoulders.",
    ],
    ["At the top, bring your head forward so the bar ends up over the middle of your feet.", "Keep your knees straight; if they bend, it becomes a push press."],
  ),
  "Standing Behind the Neck Barbell Shoulder Press": guide(
    [
      "Stand with the bar resting on your upper back, hands wider than your shoulders.",
      "Tighten your stomach and keep your chest up.",
      "Press the bar straight up until your arms are straight.",
      "Lower it slowly to about ear level behind your head.",
    ],
    ["Only do this if your shoulders move freely; switch to the front press if it feels uncomfortable.", "Keep the weight light and the movement controlled."],
  ),
  "Alternate Dumbbell Front Raise Neutral Grip": guide(
    [
      "Stand holding dumbbells at your sides, palms facing each other.",
      "Raise one dumbbell in front of you to shoulder height, thumb up and elbow slightly bent.",
      "Lower it slowly, then raise the other arm.",
      "Keep your body upright throughout.",
    ],
    ["The thumbs-up grip is often easier on the shoulders.", "Don't rock from side to side as you switch arms."],
  ),
  "One-Arm Low-Pulley Front Raise Neutral Grip": guide(
    [
      "Set a pulley low and stand with your back to the machine, holding the handle with your palm facing in.",
      "Keeping your elbow slightly bent, raise your arm in front of you to shoulder height.",
      "Pause briefly, then lower slowly.",
      "Finish your reps and switch arms.",
    ],
    ["Stand far enough away that the weight stays off the stack at the bottom.", "Keep your shoulder down, away from your ear."],
  ),
  "Two-Handed Dumbbell Front Raise": guide(
    [
      "Stand holding one dumbbell by its ends with both hands in front of your thighs.",
      "Keeping your arms nearly straight, raise the dumbbell in front of you to shoulder height.",
      "Pause, then lower it slowly.",
      "Keep your stomach tight and don't lean back.",
    ],
    ["Holding one dumbbell with both hands keeps both sides moving evenly.", "Use less weight than the two dumbbells together would weigh."],
  ),

  // ── Legs ──
  "Squat": guide(
    [
      "Rest the bar on your upper back (not your neck), hands just outside your shoulders, and step back from the rack.",
      "Stand with feet about shoulder-width apart, toes turned out slightly.",
      "Tighten your stomach, then sit down and back by bending your hips and knees together.",
      "Go as low as you can with a flat back, ideally until your thighs are at least parallel to the floor.",
      "Push through your whole foot to stand back up.",
    ],
    ["Keep your knees pointing the same way as your toes.", "Squat inside a rack with the safety bars set just below your lowest point."],
  ),
  "Leg Press": guide(
    [
      "Sit in the machine with your back flat on the pad and your feet shoulder-width apart in the middle of the platform.",
      "Release the safety handles and lower the platform by bending your knees toward your chest.",
      "Stop before your lower back starts to lift off the pad.",
      "Press the platform back up without snapping your knees straight.",
    ],
    ["Feet higher on the platform work your glutes and hamstrings more; lower works your thighs more.", "Put the safety handles back before getting out."],
  ),
  "Leg Extension": guide(
    [
      "Adjust the machine so your knees line up with its pivot and the pad rests on your lower shins.",
      "Sit back against the pad and hold the handles.",
      "Straighten your legs to lift the weight, squeezing your thighs at the top.",
      "Lower slowly until your knees are bent about 90°.",
    ],
    ["Control the lowering; don't let the weight drop.", "Keep your hips down on the seat."],
  ),
  "Lunge": guide(
    [
      "Stand tall with your feet hip-width apart, hands on your hips or by your sides.",
      "Take a long step forward and lower your body until both knees are bent about 90°.",
      "Keep your front knee over your foot and your body upright.",
      "Push through your front heel to return to standing, then switch legs.",
    ],
    ["Your back knee should come close to the floor without touching it.", "Hold dumbbells to make it harder once bodyweight feels easy."],
  ),
  "Lying Leg Curl": guide(
    [
      "Lie face down on the machine with the pad just above your heels and your knees just past the edge of the bench.",
      "Hold the handles and keep your hips pressed down.",
      "Curl your heels toward your glutes as far as you can.",
      "Lower slowly until your legs are almost straight.",
    ],
    ["Don't let your hips lift off the bench to finish the curl.", "Pull your toes toward your shins for a stronger squeeze."],
  ),
  "Hack Squat": guide(
    [
      "Stand on the platform with your back and shoulders against the pads, feet shoulder-width apart.",
      "Release the safety handles.",
      "Bend your knees and lower yourself until your thighs are about parallel to the platform.",
      "Push through your whole foot to straighten your legs, without snapping your knees locked.",
    ],
    ["Feet lower on the platform work your thighs more.", "Put the safety handles back before stepping off."],
  ),
  "Seated Leg Curl": guide(
    [
      "Sit in the machine with the back of your lower legs on the pad and the thigh pad snug on your legs.",
      "Line your knees up with the machine's pivot and hold the handles.",
      "Pull your heels down and back as far as you can.",
      "Let the pad rise slowly back to the start.",
    ],
    ["Leaning your body slightly forward gives your hamstrings a better stretch.", "Move slowly; don't let the weights bang together."],
  ),
  "Single Leg Extension": guide(
    [
      "Set up the leg extension machine with the pad on your lower shin and your knee in line with the pivot.",
      "Work one leg at a time, resting the other beside it.",
      "Straighten your working leg and squeeze your thigh at the top.",
      "Lower slowly, finish your reps and switch legs.",
    ],
    ["Good for evening out a difference in strength between your legs.", "Start with about half the weight you'd use for both legs."],
  ),
  "Front Squat": guide(
    [
      "Rest the bar on the front of your shoulders, close to your throat, with your elbows high and pointing forward.",
      "Stand with feet shoulder-width apart, toes turned out slightly.",
      "Keep your chest up and elbows high as you squat down between your legs.",
      "Go as low as you can with an upright body, then push back up.",
    ],
    ["Your shoulders hold the bar; your fingers only keep it in place.", "If your elbows drop, the bar rolls forward, so keep them high."],
  ),
  "Dumbbell Stiff-Leg Deadlift": guide(
    [
      "Stand with feet hip-width apart and knees almost straight, a dumbbell in each hand against your thighs.",
      "Keeping your back flat, push your hips back and lower the dumbbells along the front of your legs.",
      "Go down until you feel a strong stretch in your hamstrings, usually around mid-shin.",
      "Squeeze your glutes and stand back up.",
    ],
    ["Keep your knees soft, not locked.", "Stop as soon as your back starts to round."],
  ),
  "Barbell Stiff-Leg Deadlift": guide(
    [
      "Stand holding a barbell in front of your thighs with an overhand grip, feet hip-width apart.",
      "Keep your knees almost straight and your back flat.",
      "Push your hips back and lower the bar close to your legs until you feel a stretch in your hamstrings.",
      "Push your hips forward to stand back up.",
    ],
    ["Keep the bar close to your legs the whole time.", "Start light; the hamstring stretch is strong."],
  ),
  "Dumbbell Goblet Squat": guide(
    [
      "Hold one dumbbell upright against your chest, both hands cupping the top end.",
      "Stand with feet slightly wider than your shoulders, toes turned out a little.",
      "Squat down between your knees, keeping your chest up and elbows inside your knees.",
      "Push through your whole foot to stand back up.",
    ],
    ["A great way to learn the squat, since the weight in front helps you stay upright.", "Push your knees out over your toes at the bottom."],
  ),
  "Knee Tuck Jumps": guide(
    [
      "Stand with feet hip-width apart, arms by your sides.",
      "Bend your knees slightly and jump straight up.",
      "Pull your knees up toward your chest at the top of the jump.",
      "Land softly on the balls of your feet with bent knees and go into the next jump.",
    ],
    ["Land quietly; a loud landing means too much impact.", "Rest as soon as your form gets sloppy."],
  ),
  "Burpees": guide(
    [
      "Stand tall, then squat down and put your hands on the floor.",
      "Jump or step your feet back into a push-up position.",
      "Do a push-up if you like, then jump or step your feet back to your hands.",
      "Stand up and jump with your arms overhead.",
    ],
    ["Step instead of jumping to make it easier.", "Keep a pace you can hold rather than going all out and stopping."],
  ),
  "Bodyweight Squat": guide(
    [
      "Stand with feet shoulder-width apart, toes turned out slightly, arms in front of you.",
      "Push your hips back and bend your knees to sit down.",
      "Go as low as you comfortably can with your chest up and heels on the floor.",
      "Push through your feet to stand up.",
    ],
    ["Keep your knees in line with your toes.", "Squat down to a chair at first if you want a guide for depth."],
  ),
  "1.5 Rep Bodyweight Squats": guide(
    [
      "Stand with feet shoulder-width apart and squat down to the bottom.",
      "Rise halfway up, then lower back to the bottom.",
      "Stand all the way up; that's one rep.",
      "Keep your chest up and heels down throughout.",
    ],
    ["The extra half rep keeps your legs working longer without any weight.", "Move slowly and with control."],
  ),
  "Medicine Ball Squat": guide(
    [
      "Hold a medicine ball against your chest with both hands.",
      "Stand with feet shoulder-width apart, toes turned out slightly.",
      "Squat down until your thighs are about parallel to the floor, chest up.",
      "Push through your feet to stand back up.",
    ],
    ["Hold the ball out at arm's length to work your core harder.", "Keep your heels flat on the floor."],
  ),
  "Barbell Bulgarian Split Squat": guide(
    [
      "Rest a barbell on your upper back and stand about two steps in front of a bench.",
      "Reach one foot back and rest its top on the bench.",
      "Lower straight down until your front thigh is about parallel to the floor.",
      "Push through your front heel to stand up, finish your reps and switch legs.",
    ],
    ["Learn it with bodyweight or dumbbells first; balance is the hard part.", "Keep most of your weight on your front foot."],
  ),
  "Bodyweight Bulgarian Split Squat": guide(
    [
      "Stand about two steps in front of a bench and rest the top of one foot on it behind you.",
      "Put your hands on your hips, or hold something for balance.",
      "Lower straight down until your front thigh is about parallel to the floor.",
      "Push through your front heel to stand back up; switch legs after your reps.",
    ],
    ["Place your front foot farther forward to work your glutes more.", "Keep your front knee in line with your toes."],
  ),
  "Mini-Band Air Squat": guide(
    [
      "Put a mini band just above your knees and stand with feet shoulder-width apart.",
      "Press your knees out against the band.",
      "Squat down as low as you comfortably can, keeping your knees pushed out.",
      "Stand back up, keeping the band tight throughout.",
    ],
    ["The band reminds your knees not to cave in.", "A good warm-up before heavier leg work."],
  ),
  "Jump Squat": guide(
    [
      "Stand with feet shoulder-width apart.",
      "Squat down to about parallel, swinging your arms back.",
      "Jump up hard, swinging your arms up.",
      "Land softly with bent knees and go straight into the next squat.",
    ],
    ["Land on the balls of your feet and roll back to your heels.", "Stop the set when your jumps get lower."],
  ),
  "Wall Sit": guide(
    [
      "Stand with your back against a wall and walk your feet forward about half a metre.",
      "Slide down until your knees are bent about 90° and your thighs are parallel to the floor.",
      "Keep your back flat against the wall and your knees over your ankles.",
      "Hold for the set time, then slide back up.",
    ],
    ["Don't rest your hands on your thighs.", "Start with 20–30 seconds and build up."],
  ),
  "Medicine Ball Deadlift": guide(
    [
      "Stand with feet hip-width apart and a medicine ball on the floor between your feet.",
      "Push your hips back and bend your knees to grip the ball, keeping your back flat.",
      "Stand up by pushing your hips forward, holding the ball with straight arms.",
      "Lower it back to the floor the same way.",
    ],
    ["Keep the ball close to your body.", "A safe way to practise the hip movement before using a barbell."],
  ),
  "Single Leg Bodyweight Deadlift": guide(
    [
      "Stand on one leg with a slight bend in the knee.",
      "Lean forward from your hips, reaching your hands toward the floor as your free leg extends straight behind you.",
      "Lower until your body and back leg are nearly parallel to the floor, hips level.",
      "Return to standing, finish your reps and switch legs.",
    ],
    ["Touch a wall or chair lightly if you lose your balance.", "Think of a seesaw: your chest goes down as your back leg goes up."],
  ),
  "Kettlebell Sumo Deadlift": guide(
    [
      "Stand with your feet wide, toes turned out, and a kettlebell on the floor between your feet.",
      "Push your hips back and bend your knees to grab the handle with both hands, back flat.",
      "Stand up by pushing through your feet and squeezing your glutes.",
      "Lower the kettlebell back to the floor under control.",
    ],
    ["Push your knees out in line with your toes.", "Keep your chest up as you lift."],
  ),
  "Good Morning": guide(
    [
      "Rest a barbell on your upper back as for a squat, feet hip-width apart.",
      "Keep your knees slightly bent and your back flat.",
      "Push your hips back and lean forward until your body is nearly parallel to the floor or you feel a strong hamstring stretch.",
      "Push your hips forward to stand back up.",
    ],
    ["Start with a very light bar; your lower back works hard here.", "Stop before your back starts to round."],
  ),
  "Bodyweight Glute Bridge": guide(
    [
      "Lie on your back with knees bent and feet flat on the floor, hip-width apart.",
      "Press through your heels and lift your hips until your body is in a straight line from knees to shoulders.",
      "Squeeze your glutes at the top for a second.",
      "Lower your hips slowly back to the floor.",
    ],
    ["Don't arch your lower back at the top; the lift comes from your glutes.", "Move your feet closer to your hips if you feel it mostly in your hamstrings."],
  ),
  "Single Leg Glute Bridge": guide(
    [
      "Lie on your back with one knee bent and that foot flat; hold the other leg straight in the air or hug it to your chest.",
      "Press through the heel of the bent leg to lift your hips.",
      "Keep your hips level at the top and squeeze your glute.",
      "Lower slowly, finish your reps and switch legs.",
    ],
    ["Don't let the unsupported side of your hips drop.", "Get comfortable with the two-leg version first."],
  ),
  "Banded Glute Bridge": guide(
    [
      "Put a mini band just above your knees and lie on your back with knees bent and feet flat.",
      "Press your knees out against the band.",
      "Lift your hips until your body is in a straight line from knees to shoulders.",
      "Squeeze your glutes at the top, then lower slowly.",
    ],
    ["Keep pushing out against the band the whole time.", "Pause at the top for a stronger squeeze."],
  ),
  "Duck Walk": guide(
    [
      "Squat down until your thighs are about parallel to the floor, hands on your hips or out in front.",
      "Stay low and take small steps forward.",
      "Keep your chest up and your weight spread across your feet.",
      "Walk for the set distance or time, then stand up.",
    ],
    ["Stay at the same height; don't bob up and down.", "Skip it if it bothers your knees."],
  ),
  "Bird Dog": guide(
    [
      "Start on your hands and knees, hands under your shoulders and knees under your hips.",
      "Tighten your stomach and keep your back flat.",
      "Reach one arm forward and the opposite leg back until both are in line with your body.",
      "Hold for a second, return, and switch sides.",
    ],
    ["Imagine balancing a cup of water on your lower back.", "Move slowly; speed hides poor control."],
  ),
  "Groiners": guide(
    [
      "Start in a push-up position with straight arms.",
      "Bring one foot up beside the hand on the same side, landing just outside it.",
      "Let your hips sink to stretch your hip and inner thigh, then step back.",
      "Alternate sides.",
    ],
    ["Keep your back flat and your hands on the floor.", "Go slowly as a warm-up, or faster to raise your heart rate."],
  ),
  "Fire Hydrants": guide(
    [
      "Start on your hands and knees, hands under your shoulders and knees under your hips.",
      "Keeping your knee bent at 90°, lift one leg out to the side.",
      "Raise it as high as you can without tilting your hips.",
      "Lower slowly, finish your reps and switch sides.",
    ],
    ["Keep your weight centred; don't lean away from the moving leg.", "Add a mini band above your knees to make it harder."],
  ),
  "Smith Machine Hip Thrust": guide(
    [
      "Sit on the floor with your upper back against a bench and the padded Smith bar over your hips.",
      "Plant your feet flat, about hip-width apart, knees bent.",
      "Unhook the bar and push your hips up until your body is straight from knees to shoulders.",
      "Squeeze your glutes at the top, then lower under control.",
    ],
    ["Tuck your chin and keep your ribs down so you don't arch your back.", "Set the safety stops so you can rest the bar at the bottom."],
  ),
  "Barbell Hip Thrust": guide(
    [
      "Sit on the floor with your shoulder blades against a bench and a padded barbell over your hips.",
      "Plant your feet flat, hip-width apart, knees bent.",
      "Push through your heels to lift your hips until your thighs and body are in line.",
      "Squeeze your glutes, then lower the bar slowly.",
    ],
    ["At the top your shins should be roughly vertical; move your feet if they aren't.", "Keep your chin tucked and look forward, not at the ceiling."],
  ),
  "Band Seated Hip Abduction": guide(
    [
      "Sit on a bench with a mini band just above your knees and your feet flat.",
      "Sit upright or lean forward slightly.",
      "Push your knees out against the band as far as you can.",
      "Hold briefly, then let them come back slowly.",
    ],
    ["Leaning forward works your glutes more; sitting upright works your outer hips more.", "Keep the band tight even at the start of each rep."],
  ),
  "Seated Hip Abduction Machine": guide(
    [
      "Sit in the machine with the pads on the outside of your knees.",
      "Hold the handles and sit back against the pad.",
      "Push your knees apart as far as you can.",
      "Return slowly without letting the weights touch.",
    ],
    ["Pause at the widest point.", "Lean slightly forward to bring your glutes in more."],
  ),
  "Standing Cable Abduction": guide(
    [
      "Attach an ankle strap to a low pulley and put it on the ankle farther from the machine.",
      "Stand side-on to the machine and hold it for support.",
      "Lift your leg out to the side, keeping it straight and your toes pointing forward.",
      "Lower slowly, finish your reps and switch legs.",
    ],
    ["Keep your body upright; don't lean over to lift higher.", "Small, controlled movements work better than big swings."],
  ),
  "Bodyweight Frog Pump": guide(
    [
      "Lie on your back, bring the soles of your feet together and let your knees fall out to the sides.",
      "Pull your feet in close to your hips.",
      "Press through the outer edges of your feet to lift your hips, squeezing your glutes.",
      "Lower and repeat.",
    ],
    ["The movement is short; focus on the squeeze at the top.", "Don't arch your lower back."],
  ),
  "Smith Machine Frog Pump": guide(
    [
      "Lie on the floor under a Smith machine with the padded bar over your hips.",
      "Bring the soles of your feet together, knees out to the sides and feet close to your hips.",
      "Unhook the bar and push your hips up, squeezing your glutes at the top.",
      "Lower slowly and repeat.",
    ],
    ["Set the safety stops just above where the bar rests on your hips.", "Use a moderate weight; the movement is short."],
  ),
  "Banded Clams": guide(
    [
      "Lie on your side with a mini band above your knees, knees bent and hips stacked.",
      "Keep your feet together.",
      "Lift your top knee as high as you can without rolling your hips back.",
      "Lower slowly, finish your reps and switch sides.",
    ],
    ["Rest your head on your arm and keep your stomach tight.", "Slow reps work better than fast ones."],
  ),
  "Side Lying Leg Raise": guide(
    [
      "Lie on your side with your legs straight and stacked, head resting on your arm.",
      "Lift your top leg toward the ceiling, keeping it straight with your toes pointing forward.",
      "Stop before your hips start to roll back.",
      "Lower slowly, finish your reps and switch sides.",
    ],
    ["Keep the moving leg slightly behind your body rather than in front.", "Add an ankle weight once it feels easy."],
  ),
  "Glute Ham Raise": guide(
    [
      "Set yourself in the glute ham machine with your knees on the pad and your ankles locked under the rollers.",
      "Start upright with your body straight from knees to head.",
      "Slowly lower your body forward, resisting with your hamstrings.",
      "Pull yourself back up using your hamstrings and glutes.",
    ],
    ["Push off the floor with your hands at first if you can't pull yourself back up.", "Keep your hips straight; don't bend at the waist."],
  ),
  "Dumbbell Step Up": guide(
    [
      "Stand facing a bench or box with a dumbbell in each hand.",
      "Put your whole foot on the box.",
      "Push through that heel to step up until your leg is straight, then bring the other foot up.",
      "Step back down one foot at a time; finish your reps on one leg before switching.",
    ],
    ["Choose a box that puts your knee at hip height or lower.", "Don't push off with your back foot; let the front leg do the work."],
  ),
  "Lateral Mini-Band Walk": guide(
    [
      "Put a mini band around your legs just above the knees or at the ankles.",
      "Stand in a quarter squat with feet hip-width apart.",
      "Step sideways with one foot, then follow with the other, keeping the band tight.",
      "Take the set number of steps, then go back the other way.",
    ],
    ["Don't let your feet come together.", "Stay low and keep your toes pointing forward."],
  ),
  "Standing Knee Raise": guide(
    [
      "Stand tall with your feet hip-width apart.",
      "Tighten your stomach and lift one knee up toward your chest.",
      "Lower it with control and lift the other knee.",
      "Keep your back straight; don't lean back.",
    ],
    ["Hold a wall for balance if you need to.", "Go faster as a warm-up or slower to work on control."],
  ),
  "Kettlebell Swings": guide(
    [
      "Stand with feet slightly wider than your hips and a kettlebell on the floor a little in front of you.",
      "Lean forward from your hips, grab the handle with both hands and pull it back between your legs.",
      "Snap your hips forward to swing the kettlebell up to about chest height.",
      "Let it swing back between your legs, leaning from your hips again, and go into the next swing.",
    ],
    ["The power comes from your hips, not your arms.", "Keep your back flat; this is a hip movement, not a squat."],
  ),
  "Standing Cable Kickback": guide(
    [
      "Attach an ankle strap to a low pulley and put it on one ankle.",
      "Face the machine, hold it and lean forward slightly.",
      "Kick your leg straight back, squeezing your glute.",
      "Return slowly, finish your reps and switch legs.",
    ],
    ["Don't arch your lower back to kick higher.", "Keep your hips square to the machine."],
  ),
  "Donkey Kicks": guide(
    [
      "Start on your hands and knees, hands under your shoulders and knees under your hips.",
      "Keeping your knee bent at 90°, lift one leg so the sole of your foot pushes toward the ceiling.",
      "Stop when your thigh is in line with your body.",
      "Lower slowly, finish your reps and switch legs.",
    ],
    ["Keep your back flat; don't arch it to lift higher.", "Add an ankle weight or band to make it harder."],
  ),
  "Side Lying Hip Raise": guide(
    [
      "Lie on your side with your forearm on the floor under your shoulder, knees bent and stacked.",
      "Lift your hips off the floor until your body is in a straight line from knees to head.",
      "Hold for a moment, then lower.",
      "Finish your reps and switch sides.",
    ],
    ["Straighten your legs to make it harder.", "Push the floor away with your forearm."],
  ),
  "Squat Sit to Reach": guide(
    [
      "Stand with feet slightly wider than your shoulders.",
      "Squat down as deep as you can and hold the bottom, elbows inside your knees.",
      "Reach one arm up toward the ceiling, turning your chest, then bring it back down.",
      "Repeat on the other side, then stand up.",
    ],
    ["Use it as a warm-up to loosen your hips and upper back.", "Keep your heels down; put a thin plate under them if you need to."],
  ),

  // ── Back ──
  "Dumbbell Bent-Over Row (Single Arm)": guide(
    [
      "Put one knee and the same hand on a flat bench, back flat and parallel to the floor.",
      "Hold a dumbbell in the other hand with your arm hanging straight down.",
      "Pull the dumbbell up toward your hip, keeping your elbow close to your body.",
      "Lower it slowly until your arm is straight; finish your reps and switch sides.",
    ],
    ["Pull toward your hip, not your chest, to work your lats more.", "Don't twist your body to lift the weight."],
  ),
  "Wide-Grip Pulldown": guide(
    [
      "Sit at the pulldown machine with your thighs under the pads.",
      "Grip the bar wider than your shoulders with palms facing away.",
      "Lean back slightly and pull the bar down to your upper chest, driving your elbows down.",
      "Let the bar rise slowly until your arms are straight.",
    ],
    ["Think of pulling with your elbows, not your hands.", "Don't lean far back or swing to move the weight."],
  ),
  "Seated Cable Row": guide(
    [
      "Sit at the row machine with your feet on the platform and knees slightly bent.",
      "Grab the handle and sit upright with your arms straight in front.",
      "Pull the handle to your stomach, squeezing your shoulder blades together.",
      "Let your arms straighten slowly, feeling a stretch in your upper back.",
    ],
    ["Keep your body still; don't rock back and forth.", "Keep your shoulders down, away from your ears."],
  ),
  "Close-Grip Pulldown": guide(
    [
      "Attach a V-handle to the pulldown machine and sit with your thighs under the pads.",
      "Hold the handle with palms facing each other, arms straight overhead.",
      "Pull the handle to your upper chest, leaning back slightly and driving your elbows down.",
      "Return slowly until your arms are straight.",
    ],
    ["Squeeze your shoulder blades down and together at the bottom.", "Control the weight on the way up."],
  ),
  "Barbell Row": guide(
    [
      "Stand with feet hip-width apart, holding a barbell with an overhand grip just wider than your shoulders.",
      "Lean forward from your hips until your body is at about 45° or lower, back flat, knees slightly bent.",
      "Pull the bar to your lower ribs, squeezing your shoulder blades together.",
      "Lower it slowly until your arms are straight.",
    ],
    ["Keep your back at the same angle; don't stand up as you pull.", "Tighten your stomach to protect your lower back."],
  ),
  "Behind-Neck Pulldown": guide(
    [
      "Sit at the pulldown machine with a wide overhand grip on the bar.",
      "Tilt your head slightly forward.",
      "Pull the bar down behind your head to about the base of your neck.",
      "Let it rise slowly until your arms are straight.",
    ],
    ["Pulling to the front of your chest is safer for most people; only do this if your shoulders move freely.", "Use a light weight and never hit your neck with the bar."],
  ),
  "Reverse-Grip Pulldown": guide(
    [
      "Sit at the pulldown machine and grip the bar with palms facing you, about shoulder-width apart.",
      "Lean back slightly with your chest up.",
      "Pull the bar to your upper chest, keeping your elbows close to your body.",
      "Return slowly until your arms are straight.",
    ],
    ["This grip uses your biceps more.", "Don't let your shoulders shrug up at the top."],
  ),
  "Rope Pulldown": guide(
    [
      "Attach a rope to a high pulley and kneel or sit facing it.",
      "Hold an end of the rope in each hand, arms reaching up.",
      "Pull the rope down toward your chest, spreading the ends apart and driving your elbows down and back.",
      "Return slowly until your arms are straight.",
    ],
    ["Squeeze your lats at the bottom.", "Keep your body still."],
  ),
  "T-Bar Rows": guide(
    [
      "Stand over the T-bar or landmine bar and grip the handles.",
      "Lean forward from your hips with a flat back and slightly bent knees.",
      "Pull the weight up toward your chest, squeezing your shoulder blades together.",
      "Lower it slowly until your arms are straight.",
    ],
    ["Keep your chest up and back flat throughout.", "Don't jerk the weight up with your legs."],
  ),
  "Barbell Bent Over Rows Supinated Grip": guide(
    [
      "Hold a barbell with an underhand grip, hands about shoulder-width apart.",
      "Lean forward from your hips until your body is at about 45°, back flat, knees slightly bent.",
      "Pull the bar to your lower stomach, keeping your elbows close to your sides.",
      "Lower it slowly until your arms are straight.",
    ],
    ["The underhand grip works your lower lats and biceps more.", "Keep your wrists straight."],
  ),
  "Pull Up": guide(
    [
      "Hang from a bar with an overhand grip slightly wider than your shoulders, arms straight.",
      "Pull your shoulder blades down, then pull yourself up until your chin is above the bar.",
      "Lower yourself slowly until your arms are straight again.",
      "Don't swing or kick your legs.",
    ],
    ["Can't do one yet? Use an assisted machine or a band, or practise slow lowering only.", "Lead with your chest, not your chin."],
  ),
  "Behind the Neck Pull Up": guide(
    [
      "Hang from a bar with a wide overhand grip.",
      "Tilt your head slightly forward.",
      "Pull yourself up until the bar is behind your head, near the base of your neck.",
      "Lower yourself slowly until your arms are straight.",
    ],
    ["Regular pull-ups to the front are safer for most people; only do this if your shoulders move freely.", "Stop if you feel any pinching in your shoulders."],
  ),
  "Pull Up with a Supinated Grip": guide(
    [
      "Hang from a bar with your palms facing you, hands about shoulder-width apart.",
      "Pull yourself up, elbows close to your body, until your chin is over the bar.",
      "Lower yourself slowly until your arms are straight.",
      "Keep your legs still.",
    ],
    ["Also called a chin-up; usually easier than a pull-up because your biceps help more.", "Use a band or assisted machine until you can do several in a row."],
  ),
  "Straight Arm Lat Pulldown": guide(
    [
      "Stand facing a high pulley with a straight bar or rope, feet hip-width apart.",
      "Lean forward slightly and hold the bar with straight arms at about eye level.",
      "Keeping your arms straight, pull the bar down in an arc to your thighs.",
      "Let it rise slowly back to eye level.",
    ],
    ["Keep a slight bend in your elbows, but don't let it change.", "This works your lats without much help from your biceps."],
  ),
  "Dumbbell Bent Over Rows": guide(
    [
      "Hold a dumbbell in each hand and lean forward from your hips until your body is at about 45°, back flat.",
      "Let the dumbbells hang straight down, palms facing each other.",
      "Pull both dumbbells up to your sides, squeezing your shoulder blades together.",
      "Lower them slowly.",
    ],
    ["Keep your neck in line with your back; look at the floor a little ahead of you.", "Tighten your stomach to protect your lower back."],
  ),
  "Dumbbell Pullover": guide(
    [
      "Lie on a flat bench holding one dumbbell with both hands above your chest, elbows slightly bent.",
      "Lower the dumbbell in an arc behind your head until you feel a stretch in your lats and chest.",
      "Keep your elbow angle the same as you move.",
      "Pull it back over your chest along the same arc.",
    ],
    ["Grip the dumbbell firmly under the top plate.", "Use a moderate weight and stop the stretch before your shoulders complain."],
  ),
  "Barbell Pullover": guide(
    [
      "Lie on a flat bench holding a barbell or EZ bar above your chest with a narrow grip.",
      "With a slight bend in your elbows, take the bar back over your head toward the floor.",
      "Stop when you feel a stretch in your lats, around head level.",
      "Pull the bar back over your chest.",
    ],
    ["Keep the weight light; your shoulders are stretched in this position.", "Keep your lower back on the bench."],
  ),
  "Barbell Deadlift": guide(
    [
      "Stand with feet hip-width apart and the bar over the middle of your feet.",
      "Bend down and grip the bar just outside your legs, then bend your knees until your shins touch it.",
      "Lift your chest, flatten your back and tighten your stomach.",
      "Push the floor away and stand up, keeping the bar close to your legs until your hips and knees are straight.",
      "Lower it by pushing your hips back, then bend your knees once it passes them.",
    ],
    ["Never let your back round; use less weight if it does.", "Don't lean back at the top; just stand tall."],
  ),
  "Barbell Sumo Deadlift": guide(
    [
      "Stand with a wide stance, toes turned out, and the bar over the middle of your feet.",
      "Grip the bar inside your legs with your arms hanging straight down.",
      "Push your knees out, lift your chest and flatten your back.",
      "Push through your feet and stand up, bringing your hips forward at the top.",
      "Lower the bar under control.",
    ],
    ["The wide stance keeps your body more upright than a regular deadlift.", "Keep your knees in line with your toes."],
  ),
  "Trap Bar Deadlift": guide(
    [
      "Stand inside the trap bar with your feet hip-width apart.",
      "Bend down and grab the handles, back flat and chest up.",
      "Push through your feet to stand up straight.",
      "Lower the bar by bending your hips and knees together.",
    ],
    ["Easier on the lower back than a straight bar, because the weight is at your sides.", "Use the raised handles if you can't reach the low ones with a flat back."],
  ),
  "Dumbbell Deadlift": guide(
    [
      "Stand with dumbbells at your sides or in front of your thighs, feet hip-width apart.",
      "Push your hips back and bend your knees to lower the dumbbells toward the floor, back flat.",
      "Stand back up by pushing through your feet and squeezing your glutes.",
      "Keep the dumbbells close to your legs throughout.",
    ],
    ["A good way to learn the deadlift before using a barbell.", "Keep your chest up and look slightly ahead."],
  ),
  "Barbell Shrug": guide(
    [
      "Stand holding a barbell in front of your thighs with an overhand, shoulder-width grip.",
      "Keep your arms straight.",
      "Lift your shoulders straight up toward your ears as high as you can.",
      "Hold for a moment, then lower slowly.",
    ],
    ["Move straight up and down; don't roll your shoulders.", "Lifting straps help if your grip gives out first."],
  ),
  "Dumbbell Shrugs": guide(
    [
      "Stand holding a dumbbell in each hand at your sides, palms facing in.",
      "Keep your arms straight and lift your shoulders straight up.",
      "Hold the top for a second.",
      "Lower slowly all the way down.",
    ],
    ["Don't bend your elbows to lift the weight.", "Keep your head level, not pushed forward."],
  ),

  // ── Abs ──
  "Crunch": guide(
    [
      "Lie on your back with knees bent and feet flat, hands lightly behind your head or across your chest.",
      "Tighten your stomach to curl your shoulders off the floor.",
      "Lift until your shoulder blades are off the floor, then pause.",
      "Lower slowly back down.",
    ],
    ["Don't pull on your neck; your hands only support your head.", "Breathe out as you curl up."],
  ),
  "Oblique Crunch": guide(
    [
      "Lie on your back with knees bent and feet flat, hands lightly behind your head.",
      "Curl up and turn so one shoulder moves toward the opposite knee.",
      "Pause, then lower slowly.",
      "Alternate sides.",
    ],
    ["The twist comes from your body, not your elbow.", "Keep your lower back on the floor."],
  ),
  "Crunch Machine": guide(
    [
      "Adjust the seat and sit with your back against the pad, holding the handles.",
      "Tighten your stomach.",
      "Curl your body forward and down, bringing your ribs toward your hips.",
      "Return slowly without letting the weights touch.",
    ],
    ["Move from your stomach, not by pulling with your arms.", "Pick a weight you can control all the way through."],
  ),
  "Rope Ab Pulldown": guide(
    [
      "Attach a rope to a high pulley and kneel facing the machine, holding the rope beside your head.",
      "Keep your hips still and above your knees.",
      "Curl your body down, bringing your elbows toward your thighs.",
      "Return slowly until your back is straight.",
    ],
    ["Think of rounding your spine, not bending at the hips.", "Keep your hands fixed beside your head throughout."],
  ),
  "Plank": guide(
    [
      "Put your forearms on the floor with your elbows under your shoulders.",
      "Step your feet back until your head, hips and heels line up.",
      "Tighten your stomach and squeeze your glutes.",
      "Hold for the set time while breathing normally.",
    ],
    ["Don't let your hips sag or rise.", "Start with 20–30 seconds and build up."],
  ),
  "Hanging Leg Raise": guide(
    [
      "Hang from a pull-up bar with straight arms.",
      "Tighten your stomach to stop any swinging.",
      "Raise your legs, bent or straight, until your thighs are at least parallel to the floor.",
      "Lower them slowly.",
    ],
    ["Start with bent knees; straight legs are much harder.", "Curl your hips up at the top so your abs do the work, not just your hip muscles."],
  ),
  "Bent Knee Reverse Crunch": guide(
    [
      "Lie on your back with your arms by your sides, knees bent at 90° and thighs pointing up.",
      "Tighten your stomach and curl your hips off the floor, bringing your knees toward your chest.",
      "Pause, then lower your hips slowly.",
      "Keep the bend in your knees the same throughout.",
    ],
    ["Don't swing your legs to build momentum.", "Press your arms into the floor for support."],
  ),
  "Long Arm Crunch": guide(
    [
      "Lie on your back with knees bent and feet flat.",
      "Stretch your arms straight overhead, beside your ears.",
      "Curl your shoulders off the floor, keeping your arms in line with your head.",
      "Lower slowly.",
    ],
    ["Keeping your arms overhead makes a regular crunch harder.", "Don't swing your arms forward to help."],
  ),
  "Plank Get Ups": guide(
    [
      "Start in a forearm plank.",
      "Put one hand on the floor, then the other, pushing up to a straight-arm plank.",
      "Lower back down to your forearms one arm at a time.",
      "Switch which arm leads each rep.",
    ],
    ["Keep your hips still; don't rock from side to side.", "Spread your feet wider for more stability."],
  ),

  // ── Biceps ──
  "Barbell Curl": guide(
    [
      "Stand holding a barbell with an underhand grip, hands shoulder-width apart, arms straight.",
      "Keep your elbows at your sides.",
      "Curl the bar up toward your shoulders by bending your elbows.",
      "Squeeze your biceps, then lower slowly.",
    ],
    ["Don't swing your hips or lean back to lift the bar.", "Lower the bar under control on every rep."],
  ),
  "Alternating Dumbbell Curl": guide(
    [
      "Stand holding dumbbells at your sides, palms facing forward.",
      "Curl one dumbbell up toward your shoulder, keeping your elbow still.",
      "Lower it slowly, then curl the other arm.",
      "Keep your body upright throughout.",
    ],
    ["If you start with palms facing in, turn them up as you lift.", "Count each arm separately."],
  ),
  "Rope Cable Curl": guide(
    [
      "Attach a rope to a low pulley and hold an end in each hand, palms facing each other.",
      "Stand tall with your elbows at your sides.",
      "Curl the rope up toward your shoulders.",
      "Lower slowly until your arms are straight.",
    ],
    ["The palms-in grip works your forearms too.", "Keep your elbows fixed."],
  ),
  "EZ Barbell Curl": guide(
    [
      "Hold an EZ bar on the angled grips, palms facing up, arms straight.",
      "Keep your elbows at your sides.",
      "Curl the bar up toward your shoulders.",
      "Lower slowly until your arms are straight.",
    ],
    ["The angled bar is easier on your wrists than a straight bar.", "Don't use momentum."],
  ),
  "EZ Barbell Preacher Curl": guide(
    [
      "Sit at a preacher bench with the backs of your upper arms flat on the pad.",
      "Hold an EZ bar with an underhand grip on the angled handles.",
      "Curl the bar up until your forearms are nearly upright.",
      "Lower it slowly until your arms are almost straight.",
    ],
    ["Don't drop quickly into the bottom; that's where elbows get strained.", "Keep your upper arms on the pad throughout."],
  ),
  "Hammer Curl": guide(
    [
      "Stand holding dumbbells at your sides, palms facing each other.",
      "Keep your elbows at your sides.",
      "Curl the dumbbells up, keeping your palms facing in.",
      "Lower slowly.",
    ],
    ["Works your forearms as well as your biceps.", "Curl both together or one arm at a time."],
  ),
  "Incline Dumbbell Curl": guide(
    [
      "Set a bench to about 45–60° and sit back with a dumbbell in each hand, arms hanging straight.",
      "Turn your palms forward.",
      "Curl the dumbbells up without moving your upper arms.",
      "Lower slowly until your arms are straight.",
    ],
    ["Starting from this stretched position makes light weights feel heavy.", "Keep your head and back against the bench."],
  ),
  "Dumbbell Concentration Curl": guide(
    [
      "Sit on a bench with your feet wide and a dumbbell in one hand.",
      "Rest the back of that upper arm against the inside of your thigh.",
      "Curl the dumbbell up toward your shoulder.",
      "Lower slowly, finish your reps and switch arms.",
    ],
    ["Keep your upper arm pressed against your thigh.", "Squeeze at the top for a second."],
  ),
  "Single-Arm Low Pulley Cable Curl": guide(
    [
      "Set a pulley low, attach a single handle and stand facing the machine.",
      "Hold the handle palm up with your elbow at your side.",
      "Curl the handle up toward your shoulder.",
      "Lower slowly, finish your reps and switch arms.",
    ],
    ["Don't let your elbow drift forward.", "The cable keeps your biceps working even at the bottom."],
  ),
  "Straight Bar Low Pulley Cable Curl": guide(
    [
      "Attach a straight bar to a low pulley and stand facing the machine.",
      "Hold the bar with an underhand, shoulder-width grip, elbows at your sides.",
      "Curl the bar up toward your chest.",
      "Lower slowly until your arms are straight.",
    ],
    ["Stand close enough that the cable runs straight up.", "Keep your wrists straight."],
  ),
  "Standing High Pulley Cable Curl": guide(
    [
      "Stand between two high pulleys with a handle in each hand, arms out to the sides at shoulder height, palms up.",
      "Keep your upper arms still and level with your shoulders.",
      "Curl the handles toward your head.",
      "Return slowly until your arms are straight.",
    ],
    ["Use a light weight; this position is demanding on the shoulders.", "Keep your body upright."],
  ),
  "Seated Barbell Wrist Curl": guide(
    [
      "Sit on a bench with your forearms on your thighs, wrists just past your knees, palms up.",
      "Hold a light barbell.",
      "Let your wrists bend down toward the floor, then curl the bar up as high as you can.",
      "Lower slowly.",
    ],
    ["Move only at your wrists.", "Light weight and high reps work well here."],
  ),
  "Seated Barbell Wrist Extension": guide(
    [
      "Sit on a bench with your forearms on your thighs, wrists just past your knees, palms down.",
      "Hold a light barbell.",
      "Lift the backs of your hands toward the ceiling by bending at the wrists.",
      "Lower slowly.",
    ],
    ["Use less weight than for wrist curls.", "Keep your forearms flat on your thighs."],
  ),
  "Reverse Barbell Curl": guide(
    [
      "Hold a barbell with an overhand grip, hands shoulder-width apart, arms straight.",
      "Keep your elbows at your sides.",
      "Curl the bar up toward your shoulders.",
      "Lower slowly until your arms are straight.",
    ],
    ["Works your forearms and the muscle under your biceps.", "An EZ bar is easier on your wrists."],
  ),

  // ── Triceps ──
  "Lying Triceps Extension": guide(
    [
      "Lie on a flat bench holding a barbell or EZ bar above your chest with a narrow overhand grip.",
      "Keep your upper arms still, angled slightly back toward your head.",
      "Bend your elbows to lower the bar toward your forehead or just behind your head.",
      "Straighten your arms to lift it back up.",
    ],
    ["Also called skull crushers; lower slowly and keep control of the bar.", "Keep your elbows pointing up, not flaring out."],
  ),
  "Triceps Pressdown": guide(
    [
      "Attach a short straight bar to a high pulley and stand facing the machine.",
      "Grip the bar palms down with your elbows tucked at your sides.",
      "Push the bar down until your arms are straight.",
      "Let it rise slowly until your forearms are about parallel to the floor.",
    ],
    ["Keep your elbows pinned to your sides.", "Lean forward slightly, but don't use your body weight to push."],
  ),
  "Cable Rope Pushdown": guide(
    [
      "Attach a rope to a high pulley and hold an end in each hand, palms facing each other.",
      "Keep your elbows tucked at your sides.",
      "Push the rope down and spread the ends apart at the bottom.",
      "Return slowly until your forearms are about parallel to the floor.",
    ],
    ["Spreading the rope at the bottom gives a stronger squeeze.", "Move only at your elbows."],
  ),
  "Dumbbell Overhead Triceps Extension": guide(
    [
      "Sit or stand holding one dumbbell overhead with both hands, arms straight.",
      "Keep your upper arms close to your head.",
      "Bend your elbows to lower the dumbbell behind your head.",
      "Straighten your arms to lift it back up.",
    ],
    ["Tighten your stomach so your back doesn't arch.", "Lower only as far as your shoulders comfortably allow."],
  ),
  "Close Grip Bench Press": guide(
    [
      "Lie on a flat bench and grip the bar about shoulder-width apart.",
      "Lift it off the rack and hold it over your chest with straight arms.",
      "Bring the bar down to the bottom of your chest with your elbows tucked in.",
      "Press it back up until your arms are straight.",
    ],
    ["A grip much narrower than your shoulders strains the wrists.", "Use a spotter or safety bars for heavy sets."],
  ),
  "Kickback": guide(
    [
      "Hold a dumbbell in one hand and support yourself with the other hand and knee on a bench, back flat.",
      "Raise your working upper arm so it's parallel to the floor, elbow bent at 90°.",
      "Straighten your arm behind you, moving only at the elbow.",
      "Lower slowly back to 90°; finish your reps and switch arms.",
    ],
    ["Keep your upper arm still and close to your body.", "A light weight with a hard squeeze works best."],
  ),
  "Reverse Grip Cable Triceps Extension with Barbell": guide(
    [
      "Attach a straight bar to a high pulley and grip it with palms facing up.",
      "Keep your elbows tucked at your sides.",
      "Push the bar down until your arms are straight.",
      "Return slowly until your forearms are about parallel to the floor.",
    ],
    ["The underhand grip shifts the work to a different part of your triceps.", "Use less weight than for a regular pushdown."],
  ),
  "Single-Arm Cable Triceps Extension": guide(
    [
      "Attach a single handle to a high pulley and hold it in one hand, palm down.",
      "Keep your elbow tucked at your side.",
      "Push the handle down until your arm is straight.",
      "Return slowly; finish your reps and switch arms.",
    ],
    ["Working one arm at a time helps even out strength differences.", "Keep your shoulder down."],
  ),
  "Single-Arm Cable Triceps Extension with Supinated Grip": guide(
    [
      "Attach a single handle to a high pulley and hold it in one hand, palm facing up.",
      "Keep your elbow tucked at your side.",
      "Push the handle down until your arm is straight.",
      "Return slowly; finish your reps and switch arms.",
    ],
    ["The palm-up grip feels different at first, so start light.", "Keep your wrist straight."],
  ),
  "Lying Dumbbell Triceps Extension": guide(
    [
      "Lie on a flat bench holding dumbbells above your chest, palms facing each other.",
      "Keep your upper arms still.",
      "Bend your elbows to lower the dumbbells beside your head.",
      "Straighten your arms to lift them back up.",
    ],
    ["Lower slowly to protect your elbows.", "Keep your elbows pointing at the ceiling."],
  ),
  "Seated Barbell French Press": guide(
    [
      "Sit on a bench with a back rest, holding a barbell or EZ bar overhead with a narrow grip.",
      "Keep your upper arms close to your head.",
      "Bend your elbows to lower the bar behind your head.",
      "Straighten your arms to press it back up.",
    ],
    ["An EZ bar is easier on your wrists.", "Keep your back against the pad."],
  ),
  "Bench Dips": guide(
    [
      "Sit on the edge of a bench with your hands beside your hips, fingers pointing forward.",
      "Slide your hips off the bench with your legs out in front.",
      "Bend your elbows to lower your body until your upper arms are about parallel to the floor.",
      "Push back up until your arms are straight.",
    ],
    ["Bend your knees to make it easier; put your feet on another bench to make it harder.", "Don't go so deep that your shoulders hurt."],
  ),
  "Parallel Dip Bar": guide(
    [
      "Grip the parallel bars and lift yourself up on straight arms.",
      "Lean slightly forward to work your chest more, or stay upright to work your triceps more.",
      "Lower yourself until your upper arms are about parallel to the floor.",
      "Push back up until your arms are straight.",
    ],
    ["Use an assisted machine or a band if you can't do full dips yet.", "Keep your shoulders down, away from your ears."],
  ),
};

/** Steps for an exercise; custom exercises get general advice. */
export function getExerciseDetail(name: string): ExerciseDetail {
  return exerciseDetailMap[name] || {
    instructions: [
      "Set up so you can move through the full range without straining.",
      "Move slowly and with control, both lifting and lowering.",
      "Breathe out as you lift or push, and in as you return.",
      "Stop if you feel sharp pain, not just the burn of effort.",
    ],
    tips: ["Start light while you learn the movement.", "Add weight or reps a little at a time, week by week."],
  };
}
