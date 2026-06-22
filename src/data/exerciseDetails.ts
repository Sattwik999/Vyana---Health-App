/**
 * Exercise reference images and instructions for the exercise picker.
 * Data sourced from SimplyFitness.com exercise guides.
 */

export type ExerciseDetail = {
  imageUrl: string;
  instructions: string[];
  tips: string[];
};

// Category SVG icons from SimplyFitness
const categoryImages: Record<string, string> = {
  Chest: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/chest_97b63d22-696e-4488-9e6d-4dcbaa07aa38.svg?v=1680893961',
  Back: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/back.svg?v=1631823341',
  Shoulders: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/shoulders.svg?v=1631823341',
  Biceps: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/biceps.svg?v=1631823341',
  Triceps: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/triceps.svg?v=1631823341',
  Abs: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/abdominals.svg?v=1631823341',
  Legs: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/legs.svg?v=1631823341',
};

export type ImageSourceType = { uri: string };

export function getExerciseImageSource(name: string, category: string): ImageSourceType {
  const detail = exerciseDetailMap[name];
  if (detail?.imageUrl) return { uri: detail.imageUrl };
  return { uri: categoryImages[category] || categoryImages.Chest };
}

export function getCategoryImage(category: string): string {
  return categoryImages[category] || categoryImages.Chest;
}

export function isSvgUrl(url: string): boolean {
  return url.includes('.svg');
}

const exerciseDetailMap: Record<string, ExerciseDetail> = {
  // === CHEST ===
  'Barbell Bench Press': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Barbell-Bench-Press_0316b783-43b2-44f8-8a2b-b177a2cfcbfc_600x600.png?v=1612137800',
    instructions: [
      'Lie on a flat bench with feet firmly planted on the floor.',
      'Grasp the bar with a grip wider than shoulder width, forearms perpendicular to the floor.',
      'Lower the bar with control to your lower chest.',
      'Push the bar upward, contracting pectorals until arms are almost straight.',
      'Keep elbows flared outward and shoulders flat on the bench.',
    ],
    tips: ['Keep shoulder blades retracted and pinched together.', 'Drive feet into the floor for stability.'],
  },
  'Incline Dumbbell Bench Press': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Incline-Dumbbell-Bench-Press_600x600.png?v=1612137850',
    instructions: [
      'Set the bench to a 30-45 degree incline.',
      'Hold dumbbells at shoulder level with palms facing forward.',
      'Press dumbbells upward until arms are fully extended.',
      'Lower slowly with elbows at approximately 45 degrees from your torso.',
      'Feel the stretch at the bottom before pressing again.',
    ],
    tips: ['Focus on squeezing the upper chest at the top.', 'Do not let the dumbbells drift too far forward.'],
  },
  'Pec Deck': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Peck-Deck_600x600.png?v=1612137910',
    instructions: [
      'Adjust the seat so pads or handles are at chest height.',
      'Place forearms against the pads or grip the handles.',
      'Bring arms together in front of your chest in a controlled arc.',
      'Squeeze your chest hard at the center position.',
      'Return slowly to the starting position feeling the stretch.',
    ],
    tips: ['Keep a slight bend in elbows throughout.', 'Focus on the squeeze at the center for peak contraction.'],
  },
  'Cable Crossover': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Cable-Crossover_600x600.png?v=1612137870',
    instructions: [
      'Set both cables to the high position and grip the handles.',
      'Step forward and lean slightly with one foot ahead for balance.',
      'Bring handles together in front of your chest in a wide arc.',
      'Squeeze your pectorals hard at the bottom of the movement.',
      'Return slowly to the starting position with arms extended wide.',
    ],
    tips: ['Cross hands slightly at the bottom for more contraction.', 'Vary cable height to target different chest fibers.'],
  },
  'Incline Barbell Bench Press': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Incline-Barbell-Bench-Press_600x600.png?v=1612137830',
    instructions: [
      'Set the bench to a 30-45 degree incline.',
      'Grip the bar slightly wider than shoulder width.',
      'Unrack and lower the bar to your upper chest with control.',
      'Press the bar upward until arms are fully extended.',
      'Keep shoulder blades retracted throughout the movement.',
    ],
    tips: ['Do not flare elbows too wide to protect shoulders.', 'Control the descent for maximum muscle engagement.'],
  },
  'Dumbbell Bench Press': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Dumbbell-Bench-Press_600x600.png?v=1612137970',
    instructions: [
      'Lie flat on a bench holding dumbbells at chest level.',
      'Press dumbbells upward until arms are fully extended.',
      'Lower dumbbells with control, feeling the stretch at the bottom.',
      'Keep palms facing forward throughout the movement.',
      'Squeeze your chest at the top of each rep.',
    ],
    tips: ['Allows a deeper stretch than barbell bench press.', 'Keep wrists neutral and stacked over elbows.'],
  },
  'Dumbbell Fly': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Dumbbell-Fly_600x600.png?v=1612137840',
    instructions: [
      'Lie flat holding dumbbells directly above your chest.',
      'Open arms wide in a controlled arc motion.',
      'Lower until you feel a deep stretch across the chest.',
      'Bring dumbbells back together squeezing your pectorals.',
      'Maintain a slight bend in elbows throughout.',
    ],
    tips: ['Do not go too heavy - form is critical for this exercise.', 'Focus on the stretch and squeeze rather than weight.'],
  },
  'Incline Dumbbell Fly': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Incline-Dumbbell-Fly_600x600.png?v=1612137990',
    instructions: [
      'Set the bench to a 30-45 degree incline.',
      'Hold dumbbells above your chest with a slight elbow bend.',
      'Open arms wide, lowering weights to a deep stretch.',
      'Bring dumbbells back up in an arc, squeezing upper chest.',
      'Keep the motion controlled and avoid jerky movements.',
    ],
    tips: ['Targets the upper chest fibers effectively.', 'Use lighter weight than flat fly to maintain form.'],
  },
  'Chest Press Machine': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Chest-Press-Machine_600x600.png?v=1621163108',
    instructions: [
      'Adjust the seat so handles are at chest height.',
      'Sit with back flat against the pad.',
      'Grip handles and push forward until arms are extended.',
      'Do not lock elbows completely at full extension.',
      'Return slowly to the starting position.',
    ],
    tips: ['Great for isolating chest safely without a spotter.', 'Keep back flat against the pad throughout.'],
  },
  'Barbell Declined Bench Press': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Barbell-Declined-Bench-Press_600x600.png?v=1619977200',
    instructions: [
      'Set bench to a slight decline of 15-20 degrees.',
      'Secure feet under the foot pads.',
      'Grip bar slightly wider than shoulder width and unrack.',
      'Lower bar to your lower chest with control.',
      'Press bar up to full extension.',
    ],
    tips: ['Targets lower chest fibers effectively.', 'Always use a spotter for safety on decline.'],
  },
  'Dumbbell Declined Bench Press': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Dumbbell-Declined-Bench-Press_600x600.png?v=1619977242',
    instructions: [
      'Set bench to a slight decline and secure your feet.',
      'Hold dumbbells at chest level with palms facing forward.',
      'Press dumbbells up to full arm extension.',
      'Lower with control back to lower chest level.',
      'Squeeze chest at the top of each rep.',
    ],
    tips: ['Allows greater range of motion than barbell decline.', 'Keep wrists neutral throughout.'],
  },
  'Push Ups': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Push-Ups_600x600.png?v=1640121436',
    instructions: [
      'Place hands slightly wider than shoulder width on the floor.',
      'Keep body in a straight line from head to heels.',
      'Lower your chest to just above the floor.',
      'Push back up to full arm extension.',
      'Engage your core throughout the entire movement.',
    ],
    tips: ['Do not let hips sag or pike up.', 'Modify on knees if full push ups are too difficult.'],
  },
  // === BACK ===
  'Dumbbell Bent-Over Row (Single Arm)': {
    imageUrl: '',
    instructions: [
      'Place one hand and knee on a bench for support.',
      'Hold a dumbbell in the free hand with arm fully extended.',
      'Row the dumbbell to your hip, squeezing your back.',
      'Lower with control to a full stretch at the bottom.',
      'Keep torso parallel to the ground throughout.',
    ],
    tips: ['Do not rotate your torso during the pull.', 'Pull toward your hip, not your chest.'],
  },
  'Wide-Grip Pulldown': {
    imageUrl: '',
    instructions: [
      'Grip the bar wider than shoulder width with an overhand grip.',
      'Sit with thighs secured under the pad.',
      'Pull the bar to your upper chest, leaning back slightly.',
      'Squeeze your lats at the bottom of the movement.',
      'Return slowly to a full stretch at the top.',
    ],
    tips: ['Think about pulling elbows down to your hips.', 'Do not lean back excessively.'],
  },
  'Seated Cable Row': {
    imageUrl: '',
    instructions: [
      'Sit upright with feet on the platform and knees slightly bent.',
      'Grip the handle with arms fully extended.',
      'Pull the handle to your lower chest, squeezing shoulder blades.',
      'Hold the contraction briefly.',
      'Extend arms fully to the starting position for a stretch.',
    ],
    tips: ['Do not round the lower back.', 'Keep torso relatively stationary during the movement.'],
  },
  'Close-Grip Pulldown': {
    imageUrl: '',
    instructions: [
      'Attach a close-grip or V-bar handle to the pulldown machine.',
      'Sit with thighs secured and grip the handle.',
      'Pull down to your upper chest keeping elbows close.',
      'Squeeze lats at the bottom position.',
      'Return with control to a full stretch at the top.',
    ],
    tips: ['Targets lower lats more than wide grip.', 'Keep elbows close to your body throughout.'],
  },
  'Barbell Row': {
    imageUrl: '',
    instructions: [
      'Stand with feet shoulder width apart, hinge at 45 degrees.',
      'Grip the bar just outside your knees with overhand grip.',
      'Pull the bar to your lower chest or upper abdomen.',
      'Squeeze shoulder blades together at the top.',
      'Lower under control while maintaining the hinge position.',
    ],
    tips: ['Keep core braced and back flat.', 'Avoid using momentum to swing the weight.'],
  },
  'Behind-Neck Pulldown': {
    imageUrl: '',
    instructions: [
      'Grip the bar wider than shoulder width.',
      'Sit with thighs secured under the pad.',
      'Pull the bar behind your head to your upper traps.',
      'Squeeze lats and return slowly.',
      'Keep head slightly forward to clear the bar path.',
    ],
    tips: ['Requires good shoulder mobility.', 'Use lighter weight than front pulldowns.'],
  },
  'Reverse-Grip Pulldown': {
    imageUrl: '',
    instructions: [
      'Grip the bar with an underhand grip at shoulder width.',
      'Sit with thighs secured under the pad.',
      'Pull the bar to your upper chest.',
      'Squeeze lats and biceps at the bottom.',
      'Return with control to a full stretch.',
    ],
    tips: ['Great for targeting lower lats.', 'Biceps assist makes this easier than overhand grip.'],
  },
  'Rope Pulldown': {
    imageUrl: '',
    instructions: [
      'Attach a rope to the lat pulldown machine.',
      'Grip the rope ends and sit with thighs secured.',
      'Pull rope ends to either side of your face or chest.',
      'Spread rope apart at the bottom for peak contraction.',
      'Return slowly to a full stretch at the top.',
    ],
    tips: ['Provides a unique angle compared to bar pulldowns.', 'Focus on squeezing lats apart at the bottom.'],
  },
  'T-Bar Rows': {
    imageUrl: '',
    instructions: [
      'Straddle the bar or use the T-bar machine.',
      'Hinge forward and grip the handle.',
      'Pull the weight to your chest, squeezing your back.',
      'Lower under control to a full stretch.',
      'Keep chest up throughout the movement.',
    ],
    tips: ['Keep chest up and avoid rounding back.', 'Avoid excessive body English or swinging.'],
  },
  'Barbell Bent Over Rows Supinated Grip': {
    imageUrl: '',
    instructions: [
      'Grip the barbell with an underhand grip at shoulder width.',
      'Hinge forward at approximately 45 degrees.',
      'Pull the bar to your lower abdomen.',
      'Squeeze back and biceps at the top.',
      'Lower with control maintaining the hinge.',
    ],
    tips: ['Targets lower lats more than overhand grip.', 'Keep elbows close to your body.'],
  },
  'Pull Up': {
    imageUrl: '',
    instructions: [
      'Hang from the bar with an overhand grip slightly wider than shoulders.',
      'Pull yourself up until your chin clears the bar.',
      'Focus on driving elbows down and back.',
      'Lower with control to a full dead hang.',
      'Avoid swinging or kipping unless intentional.',
    ],
    tips: ['Use an assisted machine if needed.', 'Full dead hang at bottom for maximum stretch.'],
  },
  'Behind the Neck Pull Up': {
    imageUrl: '',
    instructions: [
      'Grip the bar wide, wider than a standard pull-up.',
      'Pull up bringing the bar behind your neck.',
      'Touch the bar to your upper traps.',
      'Lower with control to a dead hang.',
      'Keep head slightly forward to clear the bar.',
    ],
    tips: ['Requires excellent shoulder mobility.', 'Only perform if pain-free through full range.'],
  },
  'Pull Up with a Supinated Grip': {
    imageUrl: '',
    instructions: [
      'Hang with an underhand grip at shoulder width.',
      'Pull up until your chin clears the bar.',
      'Engage both lats and biceps throughout.',
      'Lower to a full dead hang with control.',
      'Keep core engaged to prevent swinging.',
    ],
    tips: ['Easier than overhand pull-ups for most people.', 'Also a great biceps builder.'],
  },
  'Straight Arm Lat Pulldown': {
    imageUrl: '',
    instructions: [
      'Stand facing the cable machine with a straight bar at high position.',
      'Keep arms nearly straight with a slight elbow bend.',
      'Pull the bar down to your thighs in a wide arc.',
      'Squeeze lats at the bottom of the movement.',
      'Return slowly to the starting position.',
    ],
    tips: ['Great isolation exercise for lats.', 'Keep arms nearly locked throughout the movement.'],
  },
  'Dumbbell Bent Over Rows': {
    imageUrl: '',
    instructions: [
      'Stand with feet shoulder width, hinge forward holding dumbbells.',
      'Row both dumbbells to your hips simultaneously.',
      'Squeeze your back at the top of the movement.',
      'Lower with control to a full stretch.',
      'Keep core braced and back flat throughout.',
    ],
    tips: ['Allows more range of motion than barbell rows.', 'Keep dumbbells close to your body.'],
  },
  'Dumbbell Pullover': {
    imageUrl: '',
    instructions: [
      'Lie across a bench with upper back supported.',
      'Hold one dumbbell overhead with both hands.',
      'Lower the weight behind your head in an arc until you feel a stretch.',
      'Pull the weight back over your chest using your lats.',
      'Keep a slight bend in elbows throughout.',
    ],
    tips: ['Feel the lat stretch at the bottom position.', 'Also engages chest and serratus muscles.'],
  },
  'Barbell Pullover': {
    imageUrl: '',
    instructions: [
      'Lie flat on a bench and hold a barbell overhead.',
      'Lower the bar behind your head in an arc.',
      'Feel the stretch in lats and chest at the bottom.',
      'Pull the bar back over your chest using your lats.',
      'Keep elbows slightly bent throughout.',
    ],
    tips: ['Use an EZ bar for better wrist comfort.', 'Control the weight through the full range.'],
  },
  'Barbell Deadlift': {
    imageUrl: '',
    instructions: [
      'Stand with feet hip-width apart, bar over midfoot.',
      'Hinge and grip the bar just outside your knees.',
      'Brace core, keep chest up, and drive through the floor.',
      'Lock out at the top with hips fully extended.',
      'Lower under control back to the floor.',
    ],
    tips: ['Do not round the lower back at any point.', 'Push the floor away rather than pulling the bar up.'],
  },
  'Barbell Sumo Deadlift': {
    imageUrl: '',
    instructions: [
      'Take a wide stance with toes pointed outward.',
      'Grip the bar between your legs at shoulder width.',
      'Push knees out and drive through the floor.',
      'Lock out hips at the top.',
      'Lower under control back to the starting position.',
    ],
    tips: ['More quad and hip dominant than conventional.', 'Keep chest up and back flat throughout.'],
  },
  'Trap Bar Deadlift': {
    imageUrl: '',
    instructions: [
      'Step inside the trap bar with feet hip-width apart.',
      'Grip the handles at your sides.',
      'Brace core and drive through the floor.',
      'Stand up fully and lock out at the top.',
      'Lower with control back to the ground.',
    ],
    tips: ['Easier on the lower back than barbell deadlift.', 'More quad involvement than conventional deadlift.'],
  },
  'Dumbbell Deadlift': {
    imageUrl: '',
    instructions: [
      'Stand with dumbbells at your sides.',
      'Hinge at hips, lowering dumbbells along your legs.',
      'Keep back flat and core braced throughout.',
      'Drive hips forward to stand up.',
      'Squeeze glutes at the top of the movement.',
    ],
    tips: ['Great for beginners learning the hip hinge.', 'Keep dumbbells close to your legs.'],
  },
  'Barbell Shrug': {
    imageUrl: '',
    instructions: [
      'Hold barbell at arm length in front of your thighs.',
      'Shrug shoulders straight up toward your ears.',
      'Hold at the top for 1-2 seconds.',
      'Lower with control to the starting position.',
      'Keep arms straight throughout the movement.',
    ],
    tips: ['Do not roll shoulders - straight up and down only.', 'Heavy weight with controlled form is best.'],
  },
  'Dumbbell Shrugs': {
    imageUrl: '',
    instructions: [
      'Hold dumbbells at your sides with arms straight.',
      'Shrug shoulders straight up toward your ears.',
      'Hold briefly at the top position.',
      'Lower with control.',
      'Keep arms straight and avoid bending elbows.',
    ],
    tips: ['Allows more natural arm position than barbell.', 'Go heavy but maintain full range of motion.'],
  },
  // === SHOULDERS ===
  'Dumbbell Shoulder Press': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Dumbbell-Shoulder-Press_600x600.png?v=1612138400',
    instructions: [
      'Sit on a bench with back support, holding dumbbells at shoulder level.',
      'Press the dumbbells overhead until arms are fully extended.',
      'Lower the dumbbells back to shoulder level with control.',
      'Keep core tight and back flat against the pad.',
      'Do not lock elbows completely at the top.',
    ],
    tips: ['Keep wrists stacked directly over elbows.', 'Exhale as you press up.'],
  },
  'Dumbbell Lateral Raise': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Dumbbell-Lateral-Raise_600x600.png?v=1612138420',
    instructions: [
      'Stand with dumbbells at your sides, slight bend in elbows.',
      'Raise arms out to the sides until they are parallel to the floor.',
      'Keep a slight bend in elbows throughout the movement.',
      'Lower with control back to your sides.',
      'Avoid using momentum or swinging the weights.',
    ],
    tips: ['Lead with elbows, not hands.', 'Use lighter weight for strict form and better isolation.'],
  },
  'Dumbbell Front Raise': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Dumbbell-Front-Raise_600x600.png?v=1612138440',
    instructions: [
      'Stand holding dumbbells in front of your thighs, palms facing you.',
      'Raise one or both arms to the front until parallel to the floor.',
      'Keep a slight bend in elbows throughout.',
      'Lower with control back to the starting position.',
      'Avoid leaning back or using momentum.',
    ],
    tips: ['Can be done alternating or with both arms simultaneously.', 'Do not raise higher than shoulder level.'],
  },
  'High Cable Rear Delt Fly': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/High-Cable-Rear-Delt-Fly_600x600.png?v=1612138460',
    instructions: [
      'Set cables at high position and stand between the two pulleys.',
      'Cross the cables by gripping the left handle with your right hand and vice versa.',
      'Pull handles outward and back, squeezing rear delts.',
      'Keep arms at shoulder height throughout the movement.',
      'Return to the crossed position with control.',
    ],
    tips: ['Focus on squeezing the rear delts at the end position.', 'Keep elbows slightly bent but fixed.'],
  },
  'Smith Machine Shoulder Press': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Smith-Machine-Shoulder-Press_600x600.png?v=1612138480',
    instructions: [
      'Set a bench at 90 degrees inside the Smith machine.',
      'Sit with the bar at upper chest or chin level.',
      'Unrack and press the bar overhead to full extension.',
      'Lower the bar back to chin level with control.',
      'Keep core braced and back flat against the pad.',
    ],
    tips: ['The fixed bar path allows heavier loading safely.', 'Position yourself so the bar travels straight up.'],
  },
  'Barbell Upright Row': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Barbell-Upright-Row_600x600.png?v=1612138500',
    instructions: [
      'Stand holding a barbell with an overhand grip, hands closer than shoulder width.',
      'Pull the bar straight up along your body toward your chin.',
      'Lead with your elbows, keeping them higher than your hands.',
      'Pause at the top with elbows at shoulder height.',
      'Lower with control to the starting position.',
    ],
    tips: ['Do not pull higher than shoulder level to protect shoulders.', 'A wider grip reduces shoulder impingement risk.'],
  },
  'Bent-Over Lateral Raise': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Bent-Over-Lateral-Raise_600x600.png?v=1612138520',
    instructions: [
      'Hinge forward at the hips until torso is nearly parallel to the floor.',
      'Hold dumbbells below your chest with a slight elbow bend.',
      'Raise arms out to the sides until parallel to the floor.',
      'Squeeze rear delts at the top of the movement.',
      'Lower with control to the starting position.',
    ],
    tips: ['Keep upper body stationary during the movement.', 'Use lighter weight and focus on the rear delt contraction.'],
  },
  'Cable One-Arm Lateral Raise': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Cable-One-Arm-Lateral-Raise_600x600.png?v=1612138540',
    instructions: [
      'Stand sideways to a low cable with the handle in the far hand.',
      'Keep a slight bend in your elbow.',
      'Raise your arm out to the side until parallel to the floor.',
      'Hold briefly at the top squeezing the side delt.',
      'Lower with control against the cable tension.',
    ],
    tips: ['Constant cable tension makes this very effective.', 'Lean slightly away from the cable for better range.'],
  },
  'Dumbbell Push Press': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Dumbbell-Push-Press_600x600.png?v=1612138560',
    instructions: [
      'Stand holding dumbbells at shoulder level.',
      'Dip slightly by bending your knees.',
      'Drive explosively through your legs while pressing dumbbells overhead.',
      'Lock out arms at the top.',
      'Lower dumbbells back to shoulder level and reset.',
    ],
    tips: ['The leg drive allows you to use heavier weight.', 'Great for building overhead strength and power.'],
  },
  'Barbell Push Press': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Barbell-Push-Press_600x600.png?v=1612138580',
    instructions: [
      'Hold barbell at shoulder level with a grip slightly wider than shoulders.',
      'Dip slightly by bending your knees.',
      'Drive explosively through your legs while pressing the bar overhead.',
      'Lock out arms at the top with bar over midfoot.',
      'Lower the bar back to shoulder level with control.',
    ],
    tips: ['The dip should be shallow - just a quarter squat.', 'Keep core braced throughout the entire lift.'],
  },
  'Single-Arm Cable Front Raise': {
    imageUrl: '',
    instructions: [
      'Stand with back to a low cable, gripping the handle in one hand.',
      'Keep arm straight with a slight elbow bend.',
      'Raise arm to the front until parallel to the floor.',
      'Hold briefly at the top.',
      'Lower with control against the cable tension.',
    ],
    tips: ['Constant tension throughout the range of motion.', 'Do not lean back or use momentum.'],
  },
  'Barbell Front Raise': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Barbell-Front-Raise_600x600.png?v=1612138600',
    instructions: [
      'Stand holding a barbell with an overhand grip at thigh level.',
      'Keep arms straight with a slight bend in elbows.',
      'Raise the bar to shoulder height in front of you.',
      'Hold briefly at the top.',
      'Lower with control to the starting position.',
    ],
    tips: ['Do not swing the weight or lean back.', 'Use a lighter barbell to maintain strict form.'],
  },
  'Seated Barbell Shoulder Press': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Seated-Barbell-Shoulder-Press_600x600.png?v=1612138620',
    instructions: [
      'Sit on a bench with back support at 90 degrees.',
      'Unrack the barbell at upper chest level.',
      'Press the bar overhead until arms are fully extended.',
      'Lower the bar back to upper chest level with control.',
      'Keep core tight and back flat against the pad.',
    ],
    tips: ['Seated position isolates shoulders by removing leg drive.', 'Do not arch excessively at the lower back.'],
  },
  'Seated Behind the Neck Barbell Shoulder Press': {
    imageUrl: '',
    instructions: [
      'Sit on a bench with back support.',
      'Hold the barbell behind your head at ear level.',
      'Press the bar overhead until arms are fully extended.',
      'Lower the bar back behind your neck to ear level.',
      'Keep core tight throughout the movement.',
    ],
    tips: ['Requires good shoulder mobility to perform safely.', 'Use lighter weight than front press variations.'],
  },
  'Standing Barbell Shoulder Press': {
    imageUrl: '',
    instructions: [
      'Stand with feet shoulder width apart holding barbell at upper chest.',
      'Brace your core and squeeze your glutes.',
      'Press the bar overhead until arms are locked out.',
      'Lower the bar back to upper chest with control.',
      'Keep your body rigid and avoid excessive back lean.',
    ],
    tips: ['Also called the overhead press or military press.', 'Engages core more than seated variation.'],
  },
  'Standing Behind the Neck Barbell Shoulder Press': {
    imageUrl: '',
    instructions: [
      'Stand with feet shoulder width apart, bar resting on upper traps.',
      'Press the bar from behind your neck to overhead.',
      'Lock out arms at the top.',
      'Lower the bar back to your upper traps with control.',
      'Keep core braced and avoid leaning forward.',
    ],
    tips: ['Only perform if you have excellent shoulder mobility.', 'Use lighter weight and higher reps for safety.'],
  },
  'Alternate Dumbbell Front Raise Neutral Grip': {
    imageUrl: '',
    instructions: [
      'Stand holding dumbbells at your sides with palms facing each other.',
      'Raise one arm to the front with thumb pointing up.',
      'Lift until arm is parallel to the floor.',
      'Lower with control and repeat with the other arm.',
      'Keep core tight and avoid swinging.',
    ],
    tips: ['Neutral grip reduces stress on the shoulder joint.', 'Alternate arms for balanced development.'],
  },
  'One-Arm Low-Pulley Front Raise Neutral Grip': {
    imageUrl: '',
    instructions: [
      'Stand with back to a low cable, gripping handle with one hand palm inward.',
      'Keep arm straight with a slight elbow bend.',
      'Raise arm to the front until parallel to the floor.',
      'Hold briefly at the top.',
      'Lower with control and repeat.',
    ],
    tips: ['Cable provides constant tension throughout.', 'Keep torso stationary and avoid momentum.'],
  },
  'Two-Handed Dumbbell Front Raise': {
    imageUrl: '',
    instructions: [
      'Stand holding one dumbbell with both hands at the end, arms hanging in front.',
      'Keep arms straight with a slight elbow bend.',
      'Raise the dumbbell to shoulder height.',
      'Hold briefly at the top.',
      'Lower with control to the starting position.',
    ],
    tips: ['Using one dumbbell with both hands allows focus on form.', 'Do not raise higher than shoulder level.'],
  },
  // === LEGS ===
  'Squat': {
    imageUrl: '',
    instructions: [
      'Place the bar on your upper traps with feet shoulder-width apart.',
      'Brace core, break at hips and knees simultaneously.',
      'Descend until thighs are parallel to the floor or below.',
      'Drive up through your whole foot to the starting position.',
      'Keep chest up and knees tracking over toes.',
    ],
    tips: ['Push knees out over toes during the descent.', 'Keep weight distributed on midfoot.'],
  },
  'Leg Press': {
    imageUrl: '',
    instructions: [
      'Sit with back flat against the pad.',
      'Place feet shoulder-width apart on the platform.',
      'Lower the weight until knees are at 90 degrees.',
      'Press through heels to return to the starting position.',
      'Do not lock knees fully at the top.',
    ],
    tips: ['Higher foot placement targets glutes more.', 'Lower foot placement targets quads more.'],
  },
  'Leg Extension': {
    imageUrl: '',
    instructions: [
      'Sit in the machine with the pad positioned above your ankles.',
      'Extend legs to full lockout.',
      'Squeeze quads hard at the top.',
      'Lower with control back to the starting position.',
      'Avoid using momentum to swing the weight.',
    ],
    tips: ['Pause at the top for extra contraction.', 'Do not use momentum on the way up.'],
  },
  'Lunge': {
    imageUrl: '',
    instructions: [
      'Take a large step forward with one leg.',
      'Lower your back knee toward the ground.',
      'Keep front knee over ankle, not past toes.',
      'Push off front foot to return to standing.',
      'Keep torso upright throughout the movement.',
    ],
    tips: ['Front knee stays over ankle at all times.', 'Keep weight on the front heel when pushing up.'],
  },
  'Lying Leg Curl': {
    imageUrl: '',
    instructions: [
      'Lie face down with the pad positioned above your ankles.',
      'Curl heels toward your glutes.',
      'Squeeze hamstrings hard at the top.',
      'Lower with control back to the starting position.',
      'Keep hips pressed against the pad.',
    ],
    tips: ['Do not lift hips off the pad.', 'Use full range of motion each rep.'],
  },
  'Hack Squat': {
    imageUrl: '',
    instructions: [
      'Position shoulders under the pads, feet on the platform.',
      'Release the safety and lower until thighs are parallel.',
      'Drive through your feet to return to the starting position.',
      'Keep back flat against the pad throughout.',
      'Do not lock knees at the top.',
    ],
    tips: ['Narrow stance targets outer quads.', 'Wide stance targets inner thighs more.'],
  },
  'Seated Leg Curl': {
    imageUrl: '',
    instructions: [
      'Sit in the machine with pad above ankles and thigh pad secured.',
      'Curl heels under the seat by bending knees.',
      'Squeeze hamstrings at the fully contracted position.',
      'Return with control to the starting position.',
      'Keep upper body stable throughout.',
    ],
    tips: ['Point toes to vary hamstring emphasis.', 'Do not use momentum.'],
  },
  'Single Leg Extension': {
    imageUrl: '',
    instructions: [
      'Sit in the leg extension machine.',
      'Extend one leg at a time to full lockout.',
      'Squeeze the quad at the top.',
      'Lower with control.',
      'Complete all reps on one leg before switching.',
    ],
    tips: ['Great for correcting strength imbalances.', 'Use lighter weight than bilateral version.'],
  },
  'Front Squat': {
    imageUrl: '',
    instructions: [
      'Rest barbell on front deltoids with crossed arms or clean grip.',
      'Keep elbows high and chest tall.',
      'Squat down keeping torso as upright as possible.',
      'Drive up through the full foot to standing.',
      'Maintain a braced core throughout.',
    ],
    tips: ['More quad-dominant than back squat.', 'Requires good wrist and shoulder mobility for clean grip.'],
  },
  'Dumbbell Stiff-Leg Deadlift': {
    imageUrl: '',
    instructions: [
      'Stand holding dumbbells in front of your thighs.',
      'Hinge at hips, pushing them back while keeping legs nearly straight.',
      'Lower dumbbells along your legs until you feel a hamstring stretch.',
      'Drive hips forward to return to standing.',
      'Keep back flat throughout the movement.',
    ],
    tips: ['Keep a slight bend in knees.', 'Feel the stretch in hamstrings, not lower back.'],
  },
  'Barbell Stiff-Leg Deadlift': {
    imageUrl: '',
    instructions: [
      'Stand holding barbell at thigh level with overhand grip.',
      'Hinge at hips with legs nearly straight.',
      'Lower the bar along your legs until you feel a deep hamstring stretch.',
      'Drive hips forward to return to standing.',
      'Squeeze glutes at the top.',
    ],
    tips: ['Do not round lower back.', 'Keep the bar close to your legs throughout.'],
  },
  'Dumbbell Goblet Squat': {
    imageUrl: '',
    instructions: [
      'Hold a dumbbell at chest level with both hands cupping one end.',
      'Stand with feet slightly wider than shoulder width.',
      'Squat down keeping torso upright.',
      'Push knees out and go to parallel or below.',
      'Drive up through heels to standing.',
    ],
    tips: ['Great for learning proper squat form.', 'Keep elbows inside knees at the bottom.'],
  },
  'Knee Tuck Jumps': {
    imageUrl: '',
    instructions: [
      'Stand with feet shoulder-width apart.',
      'Jump explosively upward.',
      'Tuck knees to chest at the peak of the jump.',
      'Land softly with knees slightly bent.',
      'Immediately begin the next rep.',
    ],
    tips: ['Land quietly to reduce joint impact.', 'Great for developing explosive power.'],
  },
  'Burpees': {
    imageUrl: '',
    instructions: [
      'Stand with feet shoulder-width apart.',
      'Drop into a squat and place hands on the floor.',
      'Jump feet back into a push-up position.',
      'Perform a push-up, then jump feet forward.',
      'Explode upward into a jump with arms overhead.',
    ],
    tips: ['Keep core tight during the push-up phase.', 'Move fluidly between positions.'],
  },
  'Bodyweight Squat': {
    imageUrl: '',
    instructions: [
      'Stand with feet shoulder-width apart, arms in front for balance.',
      'Sit back and down as if sitting into a chair.',
      'Lower until thighs are parallel to the floor.',
      'Drive through heels to return to standing.',
      'Keep chest up and back flat.',
    ],
    tips: ['Great for warm-ups and beginners.', 'Focus on depth and form before adding weight.'],
  },
  '1.5 Rep Bodyweight Squats': {
    imageUrl: '',
    instructions: [
      'Squat down to full depth.',
      'Come halfway up, then go back to full depth.',
      'Now stand all the way up - that is one rep.',
      'Keep tension on quads throughout.',
      'Maintain proper form on each half and full rep.',
    ],
    tips: ['Greatly increases time under tension.', 'Use for muscle building without added weight.'],
  },
  'Medicine Ball Squat': {
    imageUrl: '',
    instructions: [
      'Hold a medicine ball at chest level.',
      'Squat down keeping the ball at chest height.',
      'Lower until thighs are parallel.',
      'Drive through heels to stand.',
      'Keep torso upright throughout.',
    ],
    tips: ['The ball provides a counterbalance for better form.', 'Good for beginners building squat strength.'],
  },
  'Barbell Bulgarian Split Squat': {
    imageUrl: '',
    instructions: [
      'Place rear foot on a bench behind you, bar on upper back.',
      'Lower your back knee toward the ground.',
      'Keep front knee over ankle.',
      'Drive through front foot to return to standing.',
      'Keep torso upright throughout.',
    ],
    tips: ['Start with bodyweight to learn the balance.', 'Front foot should be far enough forward.'],
  },
  'Bodyweight Bulgarian Split Squat': {
    imageUrl: '',
    instructions: [
      'Place rear foot on a bench behind you.',
      'Lower your back knee toward the ground.',
      'Keep front shin relatively vertical.',
      'Drive through front foot to return to standing.',
      'Keep hands on hips or in front for balance.',
    ],
    tips: ['Great unilateral exercise for balance.', 'Increase difficulty by holding dumbbells.'],
  },
  'Mini-Band Air Squat': {
    imageUrl: '',
    instructions: [
      'Place a mini band just above your knees.',
      'Stand with feet shoulder-width apart.',
      'Squat down pushing knees outward against the band.',
      'Return to standing while maintaining outward knee pressure.',
      'Keep tension on the band throughout.',
    ],
    tips: ['Activates glutes and hip abductors.', 'Great as a warm-up exercise.'],
  },
  'Jump Squat': {
    imageUrl: '',
    instructions: [
      'Stand with feet shoulder-width apart.',
      'Squat down to parallel.',
      'Explode upward into a jump.',
      'Land softly with bent knees.',
      'Immediately go into the next rep.',
    ],
    tips: ['Land with soft knees to absorb impact.', 'Great for developing lower body power.'],
  },
  'Wall Sit': {
    imageUrl: '',
    instructions: [
      'Lean back against a wall and slide down to 90 degrees.',
      'Keep thighs parallel to the floor.',
      'Hold the position for the desired time.',
      'Keep back flat against the wall.',
      'Push through heels to maintain position.',
    ],
    tips: ['Start with 20-30 seconds and increase over time.', 'Great isometric quad exercise.'],
  },
  'Medicine Ball Deadlift': {
    imageUrl: '',
    instructions: [
      'Stand with a medicine ball on the floor between your feet.',
      'Hinge at hips and grip the ball.',
      'Drive through your heels to stand up.',
      'Squeeze glutes at the top.',
      'Lower the ball back to the floor with control.',
    ],
    tips: ['Great for learning the deadlift pattern.', 'Keep back flat throughout.'],
  },
  'Single Leg Bodyweight Deadlift': {
    imageUrl: '',
    instructions: [
      'Stand on one leg with a slight knee bend.',
      'Hinge forward at the hips extending the free leg behind you.',
      'Lower until torso is parallel to the floor.',
      'Drive hips forward to return to standing.',
      'Keep hips square to the ground.',
    ],
    tips: ['Great for balance and hamstring flexibility.', 'Use a wall for support if needed.'],
  },
  'Kettlebell Sumo Deadlift': {
    imageUrl: '',
    instructions: [
      'Stand with a wide stance, toes pointed out.',
      'Place kettlebell between your feet.',
      'Hinge and grip the kettlebell with both hands.',
      'Drive through your heels to stand up.',
      'Squeeze glutes at the top.',
    ],
    tips: ['Targets inner thighs and glutes.', 'Keep chest up throughout.'],
  },
  'Good Morning': {
    imageUrl: '',
    instructions: [
      'Place bar on upper back with feet shoulder-width apart.',
      'Hinge at hips pushing them back.',
      'Lower torso until nearly parallel to the floor.',
      'Drive hips forward to return upright.',
      'Keep a slight knee bend throughout.',
    ],
    tips: ['Do not round lower back.', 'Start with light weight to learn the movement.'],
  },
  'Bodyweight Glute Bridge': {
    imageUrl: '',
    instructions: [
      'Lie on back with knees bent, feet flat on floor.',
      'Drive hips up by squeezing glutes.',
      'Form a straight line from shoulders to knees.',
      'Hold briefly at the top.',
      'Lower with control.',
    ],
    tips: ['Push through heels for maximum glute activation.', 'Do not hyperextend at the top.'],
  },
  'Single Leg Glute Bridge': {
    imageUrl: '',
    instructions: [
      'Lie on back, one foot on floor, other leg extended or bent.',
      'Drive hips up using the grounded leg.',
      'Squeeze glute at the top.',
      'Lower with control.',
      'Complete all reps before switching legs.',
    ],
    tips: ['Keep hips level throughout the movement.', 'Great for glute activation and imbalance correction.'],
  },
  'Banded Glute Bridge': {
    imageUrl: '',
    instructions: [
      'Place band above knees, lie on back with knees bent.',
      'Push knees outward against the band.',
      'Drive hips up by squeezing glutes.',
      'Hold at the top with knees pushed out.',
      'Lower with control.',
    ],
    tips: ['Band adds hip abductor work to the bridge.', 'Focus on pushing knees apart at the top.'],
  },
  'Duck Walk': {
    imageUrl: '',
    instructions: [
      'Squat down to a deep squat position.',
      'Maintain the low position and walk forward.',
      'Keep thighs parallel to the floor.',
      'Take small steps while staying low.',
      'Continue for the desired distance.',
    ],
    tips: ['Very challenging for quads and glutes.', 'Keep chest up and back straight.'],
  },
  'Bird Dog': {
    imageUrl: '',
    instructions: [
      'Start on hands and knees in tabletop position.',
      'Extend right arm forward and left leg back simultaneously.',
      'Hold briefly maintaining a flat back.',
      'Return to starting position.',
      'Repeat with opposite arm and leg.',
    ],
    tips: ['Great for core stability and coordination.', 'Keep hips level - do not rotate.'],
  },
  'Groiners': {
    imageUrl: '',
    instructions: [
      'Start in a push-up position.',
      'Step one foot forward to the outside of your hand.',
      'Drop hips slightly to feel the stretch.',
      'Return foot to the starting position.',
      'Alternate legs with each rep.',
    ],
    tips: ['Great for hip mobility.', 'Move with control to maximize the stretch.'],
  },
  'Fire Hydrants': {
    imageUrl: '',
    instructions: [
      'Start on hands and knees in tabletop position.',
      'Keeping knee bent at 90 degrees, lift one leg out to the side.',
      'Raise until thigh is parallel to the floor.',
      'Lower with control.',
      'Complete all reps before switching sides.',
    ],
    tips: ['Keep core engaged to prevent hip rotation.', 'Great for hip abductor and glute activation.'],
  },
  'Smith Machine Hip Thrust': {
    imageUrl: '',
    instructions: [
      'Set up with upper back against a bench, bar across hips.',
      'Place feet flat on floor, knees bent at 90 degrees.',
      'Drive hips up until body forms a straight line.',
      'Squeeze glutes hard at the top.',
      'Lower with control.',
    ],
    tips: ['Use a pad for comfort on the bar.', 'Smith machine provides stability for heavier loads.'],
  },
  'Barbell Hip Thrust': {
    imageUrl: '',
    instructions: [
      'Set up with upper back against a bench, barbell over hips.',
      'Drive hips up until body forms a straight line.',
      'Squeeze glutes hard at the top.',
      'Lower with control.',
      'Keep chin tucked and do not hyperextend your neck.',
    ],
    tips: ['Use a barbell pad for hip comfort.', 'The gold standard exercise for glute development.'],
  },
  'Band Seated Hip Abduction': {
    imageUrl: '',
    instructions: [
      'Sit on a bench with a band around both legs above knees.',
      'Sit upright with feet together on the floor.',
      'Push knees apart against the band resistance.',
      'Hold the open position briefly.',
      'Return with control.',
    ],
    tips: ['Great for glute medius activation.', 'Keep torso upright throughout.'],
  },
  'Seated Hip Abduction Machine': {
    imageUrl: '',
    instructions: [
      'Sit in the machine with pads against outer thighs.',
      'Push legs apart against the resistance.',
      'Hold briefly at the fully open position.',
      'Return with control.',
      'Keep back flat against the pad.',
    ],
    tips: ['Focus on squeezing at the fully open position.', 'Avoid using momentum.'],
  },
  'Standing Cable Abduction': {
    imageUrl: '',
    instructions: [
      'Stand sideways to a low cable with ankle strap attached.',
      'Stand on the near leg for support.',
      'Push the cable leg outward to the side.',
      'Control the return against cable tension.',
      'Complete all reps before switching sides.',
    ],
    tips: ['Hold something for balance if needed.', 'Keep movement controlled and smooth.'],
  },
  'Bodyweight Frog Pump': {
    imageUrl: '',
    instructions: [
      'Lie on back with soles of feet together, knees out wide.',
      'Drive hips up by squeezing glutes.',
      'Hold briefly at the top.',
      'Lower with control.',
      'Keep soles pressed together throughout.',
    ],
    tips: ['Butterfly position maximizes glute engagement.', 'Great high-rep finisher for glutes.'],
  },
  'Smith Machine Frog Pump': {
    imageUrl: '',
    instructions: [
      'Set up under Smith machine with bar across hips.',
      'Assume frog position with soles together, knees wide.',
      'Drive hips up against the bar.',
      'Squeeze glutes at the top.',
      'Lower with control.',
    ],
    tips: ['Allows progressive overload on the frog pump.', 'Use a pad for comfort.'],
  },
  'Banded Clams': {
    imageUrl: '',
    instructions: [
      'Lie on side with band above knees, knees bent at 90 degrees.',
      'Keep feet together and open top knee against the band.',
      'Squeeze glute at the top of the movement.',
      'Lower with control.',
      'Complete all reps before switching sides.',
    ],
    tips: ['Keep hips stacked - do not roll backward.', 'Great for glute medius activation.'],
  },
  'Side Lying Leg Raise': {
    imageUrl: '',
    instructions: [
      'Lie on your side with legs straight and stacked.',
      'Raise the top leg upward keeping it straight.',
      'Lift to about 45 degrees.',
      'Lower with control.',
      'Complete all reps before switching sides.',
    ],
    tips: ['Keep toes pointing forward, not upward.', 'Add an ankle weight for more resistance.'],
  },
  'Glute Ham Raise': {
    imageUrl: '',
    instructions: [
      'Secure ankles in the GHR machine.',
      'Start with torso perpendicular to the floor.',
      'Lower body forward with control using hamstrings.',
      'Pull yourself back up using hamstrings and glutes.',
      'Keep body in a straight line throughout.',
    ],
    tips: ['Very challenging - use assistance if needed.', 'One of the best hamstring exercises available.'],
  },
  'Dumbbell Step Up': {
    imageUrl: '',
    instructions: [
      'Hold dumbbells at sides, face a bench or step.',
      'Step up onto the platform with one foot.',
      'Drive through the heel to stand fully on top.',
      'Step down with control.',
      'Alternate legs or complete all reps on one side.',
    ],
    tips: ['Use a height that creates a 90 degree knee angle.', 'Do not push off the back foot.'],
  },
  'Lateral Mini-Band Walk': {
    imageUrl: '',
    instructions: [
      'Place band above knees or around ankles.',
      'Assume a quarter squat position.',
      'Step sideways maintaining tension on the band.',
      'Keep feet parallel and toes forward.',
      'Walk the desired number of steps, then reverse.',
    ],
    tips: ['Keep constant tension - do not let band go slack.', 'Great warm-up for glute activation.'],
  },
  'Standing Knee Raise': {
    imageUrl: '',
    instructions: [
      'Stand tall with core engaged.',
      'Raise one knee up toward your chest.',
      'Hold briefly at the top.',
      'Lower with control.',
      'Alternate legs with each rep.',
    ],
    tips: ['Great for hip flexor strengthening.', 'Can add ankle weights for more resistance.'],
  },
  'Kettlebell Swings': {
    imageUrl: '',
    instructions: [
      'Stand with feet slightly wider than shoulders.',
      'Hinge at hips, swing kettlebell between legs.',
      'Drive hips forward explosively to swing weight up.',
      'Let gravity bring it back down, hinge again.',
      'Keep arms straight throughout - power from hips.',
    ],
    tips: ['Power comes from hips, not arms.', 'Keep core braced throughout the movement.'],
  },
  'Standing Cable Kickback': {
    imageUrl: '',
    instructions: [
      'Attach ankle strap to low cable.',
      'Face the machine and hold for balance.',
      'Kick the attached leg straight back.',
      'Squeeze glute at full extension.',
      'Return with control.',
    ],
    tips: ['Keep slight forward lean for better range.', 'Do not arch lower back excessively.'],
  },
  'Donkey Kicks': {
    imageUrl: '',
    instructions: [
      'Start on hands and knees in tabletop position.',
      'Keep knee bent at 90 degrees.',
      'Drive one heel toward the ceiling.',
      'Squeeze glute at the top.',
      'Lower with control and repeat.',
    ],
    tips: ['Do not arch lower back.', 'Keep core engaged throughout.'],
  },
  'Side Lying Hip Raise': {
    imageUrl: '',
    instructions: [
      'Lie on your side propped up on forearm.',
      'Stack feet and keep body in a straight line.',
      'Lift hips off the ground.',
      'Hold briefly at the top.',
      'Lower with control.',
    ],
    tips: ['A side plank variation targeting hip abductors.', 'Keep body in a straight line throughout.'],
  },
  'Squat Sit to Reach': {
    imageUrl: '',
    instructions: [
      'Squat down to a deep position.',
      'Reach one arm overhead and rotate slightly.',
      'Return to center.',
      'Reach with the other arm.',
      'Focus on opening up the hips and thoracic spine.',
    ],
    tips: ['Great mobility drill before squatting.', 'Move slowly and breathe deeply.'],
  },
  // === ABS ===
  'Crunch': {
    imageUrl: '',
    instructions: [
      'Lie on back with knees bent and feet flat on the floor.',
      'Place hands behind head or crossed on chest.',
      'Curl upper back off the floor using abdominals.',
      'Squeeze abs at the top of the movement.',
      'Lower slowly back to the starting position.',
    ],
    tips: ['Do not pull on your neck with your hands.', 'Focus on lifting with abs only.'],
  },
  'Oblique Crunch': {
    imageUrl: '',
    instructions: [
      'Lie on back with knees bent and feet flat.',
      'Place one hand behind head.',
      'Curl up and rotate elbow toward the opposite knee.',
      'Squeeze the obliques at the top.',
      'Lower with control and repeat.',
    ],
    tips: ['Feel the contraction in the side of your abs.', 'Alternate sides or do one side at a time.'],
  },
  'Crunch Machine': {
    imageUrl: '',
    instructions: [
      'Sit in the machine and grip handles above shoulders.',
      'Crunch forward bringing chest toward hips.',
      'Squeeze abs at full contraction.',
      'Return slowly to the starting position.',
      'Control the negative portion of each rep.',
    ],
    tips: ['Adjust weight to maintain proper form.', 'Do not use arms to pull the weight down.'],
  },
  'Rope Ab Pulldown': {
    imageUrl: '',
    instructions: [
      'Kneel facing cable machine with rope attachment at high position.',
      'Hold rope behind your head.',
      'Crunch down bringing elbows toward knees.',
      'Squeeze abs hard at the bottom.',
      'Return slowly to the starting position.',
    ],
    tips: ['Curl your spine - do not just hinge at hips.', 'Keep hips stationary throughout.'],
  },
  'Plank': {
    imageUrl: '',
    instructions: [
      'Place forearms on the floor with elbows under shoulders.',
      'Extend legs back, body in a straight line.',
      'Engage core and glutes to maintain position.',
      'Hold without letting hips sag or pike up.',
      'Breathe steadily throughout the hold.',
    ],
    tips: ['Start with 20-30 second holds and increase.', 'Do not hold your breath.'],
  },
  'Hanging Leg Raise': {
    imageUrl: '',
    instructions: [
      'Hang from a pull-up bar with straight arms.',
      'Raise legs until they are parallel to the floor or higher.',
      'Control the descent and avoid swinging.',
      'Keep core engaged throughout the movement.',
      'Fully extend legs at the bottom before the next rep.',
    ],
    tips: ['Bend knees if straight legs are too difficult.', 'Avoid using excessive momentum.'],
  },
  'Bent Knee Reverse Crunch': {
    imageUrl: '',
    instructions: [
      'Lie on back with knees bent at 90 degrees.',
      'Lift hips off the floor bringing knees toward chest.',
      'Squeeze lower abs at the top.',
      'Lower hips back down with control.',
      'Keep shoulders flat on the floor.',
    ],
    tips: ['Focus on lifting hips, not just pulling knees.', 'Keep the movement slow and controlled.'],
  },
  'Long Arm Crunch': {
    imageUrl: '',
    instructions: [
      'Lie on back with arms extended straight overhead.',
      'Keep arms alongside your ears throughout.',
      'Crunch up lifting shoulder blades off the floor.',
      'Squeeze abs at the top.',
      'Lower with control.',
    ],
    tips: ['Extended arms increase leverage making it harder.', 'Keep arms straight throughout the movement.'],
  },
  'Plank Get Ups': {
    imageUrl: '',
    instructions: [
      'Start in a forearm plank position.',
      'Push up to high plank one arm at a time.',
      'Lower back to forearm plank one arm at a time.',
      'Alternate which arm leads each rep.',
      'Keep hips as level as possible throughout.',
    ],
    tips: ['Minimize hip rotation during transitions.', 'Engage core to prevent swaying.'],
  },
  // === BICEPS ===
  'Barbell Curl': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Barbell-Curl_f38580d5-412e-4082-b453-5d319afa94fd_600x600.png?v=1612137128',
    instructions: [
      'Stand with knees slightly bent and back straight.',
      'Hold the bar with hands in supination about shoulder width apart.',
      'Raise the bar by bending the forearms without swinging.',
      'Contract your biceps in the high position.',
      'Slowly return to the initial position keeping elbows close to body.',
    ],
    tips: ['Avoid swinging the body to generate momentum.', 'Keep elbows pinned to your sides throughout.'],
  },
  'Alternating Dumbbell Curl': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Alternating-Dumbbell-Curl_ad879dc4-b4fb-4ca7-b2b1-6e1eb5d78252_600x600.png?v=1612137169',
    instructions: [
      'Stand with knees slightly bent and back straight.',
      'Hold a dumbbell in each hand in a neutral grip along the body.',
      'Raise one dumbbell by bending the forearm, rotating wrist outward.',
      'Contract your biceps when hand is supine in the upright position.',
      'Slowly return to initial position and alternate arms.',
    ],
    tips: ['Keep elbow close to body during the movement.', 'Rotate wrist outward as you curl up.'],
  },
  'Rope Cable Curl': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Rope-Cable-Curl_6216e254-5f77-462c-9954-ea210fff8a70_600x600.png?v=1612137195',
    instructions: [
      'Stand in front of the pulley with knees slightly bent.',
      'Grasp the rope with both hands in neutral grip, arms relaxed.',
      'Bend your forearms bringing hands close to shoulders.',
      'Do not bring elbows too far forward.',
      'Contract biceps in high position and slowly return to start.',
    ],
    tips: ['Constant cable tension makes this very effective.', 'Keep elbows stationary throughout.'],
  },
  'EZ Barbell Curl': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/EZ-Barbell-Curl_600x600.png?v=1612137217',
    instructions: [
      'Stand with knees slightly bent and back straight.',
      'Hold EZ bar at the angled grips in supination.',
      'Curl up keeping elbows pinned to sides.',
      'Squeeze biceps at the top.',
      'Lower with control to full extension.',
    ],
    tips: ['Easier on wrists than a straight bar.', 'Do not use momentum to swing the weight.'],
  },
  'EZ Barbell Preacher Curl': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/EZ-Barbell-Preacher-Curl_600x600.png?v=1612137235',
    instructions: [
      'Sit at preacher bench with upper arms resting on the pad.',
      'Grip EZ bar at the inner angles in supination.',
      'Curl the weight up with control.',
      'Squeeze biceps at the top.',
      'Lower fully, feeling the stretch at the bottom.',
    ],
    tips: ['Do not hyperextend at the bottom.', 'Great for isolating biceps without cheating.'],
  },
  'Hammer Curl': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Hammer-Curl_600x600.png?v=1612137253',
    instructions: [
      'Stand with knees slightly bent and back straight.',
      'Hold dumbbells with neutral (hammer) grip at your sides.',
      'Curl up keeping palms facing each other throughout.',
      'Contract biceps and brachialis at the top.',
      'Lower slowly to the starting position.',
    ],
    tips: ['Targets brachialis and forearms for arm thickness.', 'Keep upper arms stationary.'],
  },
  'Incline Dumbbell Curl': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Incline-Dumbbell-Curl_600x600.png?v=1612137271',
    instructions: [
      'Sit on an incline bench set to 45-60 degrees.',
      'Let arms hang straight down with dumbbells, palms forward.',
      'Curl up without moving upper arms from the hanging position.',
      'Squeeze biceps at the top.',
      'Lower to a full stretch slowly.',
    ],
    tips: ['Intense stretch on the long head of biceps.', 'Use lighter weight than standing curls.'],
  },
  'Dumbbell Concentration Curl': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Dumbbell-Concentration-Curl_600x600.png?v=1612137289',
    instructions: [
      'Sit on a bench and lean forward slightly.',
      'Brace elbow against your inner thigh.',
      'Curl the dumbbell toward your shoulder with full focus.',
      'Squeeze hard at the top.',
      'Lower with control to full extension.',
    ],
    tips: ['Eliminates all cheating and momentum.', 'Focus on peak contraction at the top.'],
  },
  'Single-Arm Low Pulley Cable Curl': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Single-Arm-Low-Pulley-Cable-Curl_600x600.png?v=1612137307',
    instructions: [
      'Stand sideways to a low cable and grip the handle with one hand.',
      'Keep elbow at your side with arm extended.',
      'Curl up squeezing biceps at the top.',
      'Lower with control against the constant tension.',
      'Complete all reps before switching arms.',
    ],
    tips: ['Great for fixing strength imbalances.', 'Constant tension throughout the movement.'],
  },
  'Straight Bar Low Pulley Cable Curl': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Straight-Bar-Low-Pulley-Cable-Curl_600x600.png?v=1612137325',
    instructions: [
      'Stand facing a low cable with straight bar attached.',
      'Grip bar shoulder-width in supination.',
      'Curl bar up keeping elbows at your sides.',
      'Squeeze at the top.',
      'Lower with control.',
    ],
    tips: ['Constant cable tension throughout the range of motion.', 'Do not lean back during the curl.'],
  },
  'Standing High Pulley Cable Curl': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Standing-High-Pulley-Cable-Curl_600x600.png?v=1612137343',
    instructions: [
      'Stand between two high pulleys and grip the handles.',
      'Keep upper arms parallel to the floor.',
      'Curl hands toward your head.',
      'Squeeze biceps in the flexed position.',
      'Extend back with control.',
    ],
    tips: ['Classic front double biceps pose curl.', 'Keep upper arms stationary and parallel to the floor.'],
  },
  'Seated Barbell Wrist Curl': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Seated-Barbell-Wrist-Curl_600x600.png?v=1612137361',
    instructions: [
      'Sit with forearms resting on thighs, palms facing up.',
      'Hold barbell and let wrists extend down over your knees.',
      'Curl wrists up squeezing forearm flexors.',
      'Hold briefly at the top.',
      'Lower with control back to the stretched position.',
    ],
    tips: ['Targets forearm flexors directly.', 'Use light weight with higher reps for best results.'],
  },
  'Seated Barbell Wrist Extension': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Seated-Barbell-Wrist-Extension_600x600.png?v=1612137379',
    instructions: [
      'Sit with forearms on thighs, palms facing down.',
      'Hold barbell and let wrists flex down over your knees.',
      'Extend wrists up as high as possible.',
      'Hold briefly at the top.',
      'Lower with control.',
    ],
    tips: ['Targets forearm extensors.', 'Important for balanced grip strength development.'],
  },
  'Reverse Barbell Curl': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Reverse-Barbell-Curl_600x600.png?v=1612137397',
    instructions: [
      'Stand holding barbell with an overhand (pronated) grip.',
      'Keep elbows close to your sides.',
      'Curl up by bending forearms.',
      'Contract at the top.',
      'Lower slowly to the starting position.',
    ],
    tips: ['Targets brachioradialis and forearm extensors.', 'Use lighter weight than regular curls.'],
  },
  // === TRICEPS ===
  'Lying Triceps Extension': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Lying-Triceps-Extension_600x600.png?v=1612138100',
    instructions: [
      'Lie flat on a bench, hold barbell or EZ bar overhead.',
      'Lower the weight toward your forehead by bending elbows.',
      'Keep upper arms stationary and perpendicular to the floor.',
      'Extend arms back to the starting position.',
      'Squeeze triceps at the top.',
    ],
    tips: ['Go slightly behind head for a deeper stretch.', 'Control the weight carefully to protect elbows.'],
  },
  'Triceps Pressdown': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Triceps-Pressdown_600x600.png?v=1612138120',
    instructions: [
      'Stand facing cable machine with a straight bar attachment.',
      'Keep elbows pinned to your sides.',
      'Press down until arms are fully extended.',
      'Squeeze triceps hard at the bottom.',
      'Return to the starting position with control.',
    ],
    tips: ['Do not let elbows flare out.', 'Keep upper arms stationary throughout.'],
  },
  'Cable Rope Pushdown': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Cable-Rope-Pushdown_600x600.png?v=1612138140',
    instructions: [
      'Stand facing cable machine with rope attachment.',
      'Keep elbows pinned to your sides.',
      'Push down and spread rope ends apart at the bottom.',
      'Squeeze triceps at full extension.',
      'Return with control to the starting position.',
    ],
    tips: ['Spreading the rope hits the lateral head more.', 'Keep elbows pinned to sides throughout.'],
  },
  'Dumbbell Overhead Triceps Extension': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Dumbbell-Overhead-Triceps-Extension_600x600.png?v=1612138160',
    instructions: [
      'Hold one dumbbell overhead with both hands.',
      'Lower the weight behind your head by bending elbows.',
      'Keep elbows close to your head and pointing forward.',
      'Extend arms fully overhead.',
      'Squeeze triceps at the top.',
    ],
    tips: ['Keep elbows close to your head throughout.', 'Targets the long head of triceps effectively.'],
  },
  'Close Grip Bench Press': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Close-Grip-Bench-Press_600x600.png?v=1612138180',
    instructions: [
      'Lie flat on bench and grip the bar at shoulder width or narrower.',
      'Lower the bar to your lower chest keeping elbows tucked.',
      'Press up to full lockout.',
      'Keep wrists straight throughout the movement.',
      'Squeeze triceps at the top.',
    ],
    tips: ['Grip should not be too narrow to avoid wrist strain.', 'Great compound movement for triceps mass.'],
  },
  'Kickback': {
    imageUrl: 'https://cdn.shopify.com/s/files/1/0269/5551/3900/files/Kickback_600x600.png?v=1612138200',
    instructions: [
      'Hinge forward with upper arm parallel to the floor.',
      'Extend your forearm back until arm is completely straight.',
      'Squeeze triceps at full extension.',
      'Lower with control back to 90 degrees.',
      'Keep upper arm stationary throughout.',
    ],
    tips: ['Keep upper arm still - only forearm moves.', 'Use lighter weight for strict form.'],
  },
  'Reverse Grip Cable Triceps Extension with Barbell': {
    imageUrl: '',
    instructions: [
      'Stand facing cable machine with a straight bar at high position.',
      'Grip the bar with an underhand (supinated) grip.',
      'Press the bar down until arms are fully extended.',
      'Squeeze triceps at the bottom.',
      'Return with control to the starting position.',
    ],
    tips: ['Underhand grip targets the medial head more.', 'Keep elbows pinned at your sides.'],
  },
  'Single-Arm Cable Triceps Extension': {
    imageUrl: '',
    instructions: [
      'Stand sideways to cable machine at high position.',
      'Grip the handle with one hand, elbow at your side.',
      'Extend arm fully, squeezing triceps.',
      'Return with control to the starting position.',
      'Complete all reps before switching arms.',
    ],
    tips: ['Great for fixing triceps imbalances.', 'Keep elbow completely stationary.'],
  },
  'Single-Arm Cable Triceps Extension with Supinated Grip': {
    imageUrl: '',
    instructions: [
      'Stand sideways to cable machine at high position.',
      'Grip the handle with an underhand grip.',
      'Extend arm fully, rotating palm up at the bottom.',
      'Squeeze triceps at full extension.',
      'Return with control.',
    ],
    tips: ['Targets the medial head from a different angle.', 'Focus on the squeeze at the bottom.'],
  },
  'Lying Dumbbell Triceps Extension': {
    imageUrl: '',
    instructions: [
      'Lie flat on a bench holding dumbbells overhead.',
      'Lower dumbbells toward your temples by bending elbows.',
      'Keep upper arms stationary.',
      'Extend back to the starting position squeezing triceps.',
      'Control the weight through the full range.',
    ],
    tips: ['Allows a more wrist-friendly angle than barbell.', 'Can go slightly behind head for more stretch.'],
  },
  'Seated Barbell French Press': {
    imageUrl: '',
    instructions: [
      'Sit upright on a bench and hold barbell overhead.',
      'Lower the bar behind your head by bending elbows.',
      'Keep elbows pointing forward throughout.',
      'Extend arms fully back overhead.',
      'Squeeze triceps at the top.',
    ],
    tips: ['Great stretch for the long head of triceps.', 'Use an EZ bar for better wrist comfort.'],
  },
  'Bench Dips': {
    imageUrl: '',
    instructions: [
      'Place hands on bench behind you with fingers forward.',
      'Extend feet forward with heels on the ground.',
      'Lower body by bending elbows to approximately 90 degrees.',
      'Push back up to full arm extension.',
      'Keep back close to the bench throughout.',
    ],
    tips: ['Extend legs further for more difficulty.', 'Do not go too deep to protect shoulders.'],
  },
  'Parallel Dip Bar': {
    imageUrl: '',
    instructions: [
      'Grip parallel bars and support your bodyweight with arms straight.',
      'Lower body by bending elbows until upper arms are parallel to floor.',
      'Push back up to full lockout.',
      'Keep torso upright to target triceps more.',
      'Control the descent on each rep.',
    ],
    tips: ['Lean forward more to shift focus to chest.', 'Stay upright for maximum triceps engagement.'],
  },
};

/**
 * Get exercise detail by name. Falls back to a generic entry if not found.
 */
export function getExerciseDetail(name: string): ExerciseDetail {
  return exerciseDetailMap[name] || {
    imageUrl: '',
    instructions: [
      'Perform the exercise with proper form.',
      'Control the weight throughout the movement.',
      'Focus on mind-muscle connection.',
      'Breathe out on exertion, in on the return.',
    ],
    tips: ['Start light to learn the movement pattern.', 'Progressive overload over time.'],
  };
}
