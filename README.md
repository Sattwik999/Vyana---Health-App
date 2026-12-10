<p align="center">
  <img src="assets/app-icon.png" alt="Vyana Health Logo" width="120" height="120" style="border-radius: 20px;" />
</p>

<h1 align="center">Vyana Health</h1>

<p align="center">
  <strong>An offline-first, all-in-one AI-powered wellness companion — built for free, designed for everyone.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React_Native-0.85-61DAFB?logo=react&logoColor=white" alt="React Native" />
  <img src="https://img.shields.io/badge/Expo_SDK-56-000020?logo=expo&logoColor=white" alt="Expo" />
  <img src="https://img.shields.io/badge/TypeScript-6.0-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/SQLite-Offline_First-003B57?logo=sqlite&logoColor=white" alt="SQLite" />
  <img src="https://img.shields.io/badge/Groq-AI_Powered-F55036" alt="Groq" />
  <img src="https://img.shields.io/badge/License-MIT-green" alt="MIT License" />
</p>

---

## 🧠 What is Vyana?

**Vyana Health** is a mobile wellness application that consolidates everything you need for a healthy lifestyle into a **single, free, offline-first app**. Instead of juggling 5–6 different paid apps for step tracking, nutrition, meditation, workouts, and AI coaching, Vyana brings it all together with **zero subscription cost** and **zero backend dependency**.

The app is designed with an **Indian-first** approach — the AI assistant understands regional diets (Bengali, South Indian, etc.) and provides culturally relevant health advice.

---

## ✨ Key Features

| Feature | Description |
|---------|-------------|
| 📊 **Smart Dashboard** | Time-based dynamic UI (morning/noon/evening/night), analog clock, weather widget with AQI & rain probability, progress-ring metric cards |
| 🚶 **Step Tracking** | Android Health Connect totals (de-duplicated across apps) every 15 seconds, plus live steps from the phone's step sensor between Health Connect syncs |
| 🤖 **AI Health Assistant** | Context-aware chatbot powered by gpt-oss (via Groq) that reads your local data to give personalized advice, with Whisper voice input. It can also act: schedule tasks and repeating reminders, tick things off, log food and sleep, change goals and remember facts, each with Undo |
| 🧘 **Guided Meditation** | Timed breathing sessions (4-4-6 cycle), ambient OM audio, animated pulsing orb, post-session mood logging |
| 🧘‍♀️ **Yoga Room** | Age/weight-based yoga plan generator with pose-by-pose timer, 3 focus modes (flexibility/strength/relaxation) |
| 💪 **Gym & Workouts** | Exercise catalog with drawings of each movement, custom workout plan creation, saved workout routines, pre-built plans; all images are bundled, so the Gym works offline |
| 🍽️ **Nutrition Tracking** | Say what you ate in chat ("250 g rice and 2 rotis"): calories, protein, carbs and fat are worked out on the phone from a 160-food table with Indian names and portions, including about 60 everyday Indian dishes (poha, chole, khichdi, paneer butter masala, chai...); dishes not in the table are logged as AI estimates |
| 😴 **Sleep Tracking** | Manual sleep logging with daily totals and goal tracking |
| ✅ **Daily Routines** | Task management with morning/afternoon/evening categories, drag-and-drop reordering |
| ⏱️ **Pomodoro Timer** | Built-in focus timer for productivity |
| 👤 **Onboarding & Profile** | Guided setup (goal, body, activity, diet, training, daily rhythm) with recommended daily targets; answers are remembered for the AI coach and editable in Profile; resumes where you left off |

---

## 🏗️ Architecture

<p align="center">
  <img src="assets/architecture.png" alt="Vyana Health Architecture" width="700" />
</p>

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| **Framework** | React Native 0.85 + Expo SDK 56 |
| **Language** | TypeScript 6.x |
| **State Management** | Zustand 5.x |
| **Local Database** | expo-sqlite (WAL mode) — offline-first core |
| **UI** | React Native Paper (MD3 Dark) + Custom Glass Morphism Tab Bar |
| **Navigation** | React Navigation v7 (Bottom Tabs + Native Stack) |
| **Health Data** | react-native-health-connect (Android Health Connect SDK) |
| **AI/LLM** | Groq API — gpt-oss-120b / gpt-oss-20b, Whisper Large v3 Turbo for voice (Hugging Face optional fallback) |
| **Weather** | Open-Meteo API (free, no API key) |
| **Location** | expo-location |
| **Audio** | expo-audio (meditation ambient sounds) |
| **Animations** | React Native Reanimated 4.x + Animated API |
| **Charts** | react-native-chart-kit + react-native-svg |
| **Fonts** | Google Fonts — Poppins (400/600/700) |
| **Build** | EAS (Expo Application Services) |

---

## 🎯 Design Philosophy

### Offline-First
All core data lives in **SQLite locally on-device**. The app works fully without internet for tracking, routines, workouts, and meditation. Only the AI chat and weather features require connectivity.

### Zero Cost
- **No backend server** — all data is on-device
- **Free AI** — Groq free-tier inference (model fallback + retry logic)
- **Free weather** — Open-Meteo API requires no API key
- **No subscription** — the app is completely free to use

### All-in-One
Instead of 5+ separate apps (step tracker, calorie counter, meditation app, workout planner, AI coach), Vyana combines everything into a cohesive experience with shared context — your AI assistant knows your meals, sleep, steps, and meditation history.

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** >= 18.x
- **npm** or **yarn**
- **Android Studio** (for Android emulator/device)
- **Expo CLI** (`npx expo`)
- **EAS CLI** (optional, for cloud builds)

### Installation

```bash
# Clone the repository
git clone https://github.com/Sattwik999/Vyana---Health-App.git
cd Vyana---Health-App

# Install dependencies
npm install

# Create a .env file in the project root with your Groq API key:
echo "EXPO_PUBLIC_GROQ_API_KEY=your_key_here" > .env
```

### Running the App

```bash
# Start the Expo dev server
npx expo start

# Run on Android device/emulator
npx expo run:android

# Prebuild native projects (required for Health Connect)
npx expo prebuild
```

### Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `EXPO_PUBLIC_GROQ_API_KEY` | Groq API key for AI chat and voice input | Yes (for AI features) |
| `EXPO_PUBLIC_HF_API_KEY` | Hugging Face API key, used only as a fallback when Groq fails | No |

> 💡 Get a free Groq API key at [console.groq.com/keys](https://console.groq.com/keys)
>
> ⚠️ `EXPO_PUBLIC_` values are built into the app, so anyone with the APK can extract them. Use a key you can revoke, and route requests through your own server before a public release.

---

## 📱 Building for Production

```bash
# Install EAS CLI
npm install -g eas-cli

# Login to Expo
eas login

# Build for Android (development)
eas build --platform android --profile development

# Build for Android (production APK/AAB)
eas build --platform android --profile production
```

---

## 📂 Project Structure

```
src/
├── components/          # Reusable UI components
│   ├── modals/          # Bottom sheet modals (Steps, Calories, etc.)
│   ├── GlassTabBar.tsx  # Custom glassmorphism bottom tab bar
│   ├── MetricCard.tsx   # Dashboard metric cards with progress rings
│   └── ...
├── constants/
│   └── theme.ts         # Dark theme colors, spacing, typography
├── hooks/
│   └── useStepTracker.ts # Health Connect step tracking hook
├── navigation/
│   ├── AppNavigator.tsx  # Root stack navigator
│   ├── TabNavigator.tsx  # Bottom tab navigator
│   └── types.ts          # Navigation type definitions
├── screens/
│   ├── DashboardScreen.tsx
│   ├── WellnessScreen.tsx   # Meditation + Yoga
│   ├── GymScreen.tsx        # Workouts
│   ├── RoutineScreen.tsx    # Daily tasks
│   ├── AIChatScreen.tsx     # AI Health Assistant
│   ├── ProfileScreen.tsx
│   ├── OnboardingScreen.tsx
│   └── ...
├── services/
│   ├── offlineDatabase.ts   # SQLite schema + CRUD operations
│   ├── chatHistoryService.ts # Chat persistence layer
│   ├── healthConnect.ts      # Health Connect SDK wrapper
│   ├── stepTracker.ts        # Singleton step polling service
│   ├── aiProviders.ts        # AI providers (Groq, Hugging Face), models, request body
│   ├── aiChat.ts             # Chat request with model fallback/retry
│   ├── aiChatStream.ts       # Streaming chat request
│   ├── weather.ts            # Open-Meteo weather service
│   └── aiContext.ts          # Dynamic AI prompt builder from user data
├── store/
│   └── useUserStore.ts       # Zustand global state
├── types/
│   └── models.ts             # TypeScript data models
└── utils/
    ├── fitBuddyPrompt.ts     # AI system prompt (Indian diet focused)
    └── date.ts               # Date formatting utilities
```

---

## 🔑 Key Technical Highlights

### Context-Aware AI
The AI assistant doesn't just answer generic questions — it pulls **real-time user data** from SQLite (today's protein intake, sleep hours, step count, meditation streak, goals) and injects it into the system prompt. This means advice like *"You've had 45g protein so far, you need 85g more — try a paneer sandwich"* is generated dynamically.

### Health Connect Integration
Full native integration with Android's Health Connect SDK:
- Permission management with graceful degradation
- Auto-reconnection on app foreground via AppState listener
- 15-second polling for near real-time step data
- Fallback UI with Play Store link if Health Connect isn't installed

### Model Fallback Strategy
The AI service tries Groq's **gpt-oss-120b** first, then **gpt-oss-20b**. Each model has its own rate limit, so a 429 moves straight to the next model, and a 503 is retried once. If `EXPO_PUBLIC_HF_API_KEY` is also set, Hugging Face's Llama models are tried last. Only recent chat history is sent, to stay under Groq's free-tier limit of 8K tokens per minute.

### Chat Agent
The chat can act in the app through tools that run on the phone (`src/services/agent`): `get_day`, `get_history`, `add_task`, `update_task`, `log_sleep`, `log_food`, `set_goal` and `remember`. Changes happen straight away and each one shows in the chat with **Undo**. Tools check every input, block duplicate tasks, and allow at most 5 changes per message. Run the offline tests with `sh tests/run-agent.sh`.

### Food Data
When you log food in chat, the AI only reads your sentence; the numbers come from `src/data/foodTable.ts`, so the same input always gives the same result. Nutrition per 100 g is from **USDA FoodData Central** (public domain, CC0): U.S. Department of Agriculture, Agricultural Research Service, FoodData Central, [fdc.nal.usda.gov](https://fdc.nal.usda.gov). Indian names and portion sizes (roti, katori, plate…) are Vyana's own approximations. To rebuild the table, download the SR Legacy and FNDDS CSV files from FoodData Central and run `python3 -I scripts/food-table/build_food_table.py <usda-dir> src/data/foodTable.ts`. Everyday Indian dishes USDA doesn't have (poha, chole, khichdi, butter chicken, gulab jamun, chai and about 50 more) are Vyana's own typical home recipes, computed from USDA ingredient values (raw ingredients in grams and the cooked weight are listed in the build script); recipes and thickness vary, so treat these as typical values. Paneer uses USDA's whole-milk mozzarella values, because USDA's own paneer entry lists 22.5 g carbs per 100 g.

### Exercise Drawings
The how-to steps and tips for each exercise (`src/data/exerciseDetails.ts`) are written for Vyana. Exercise drawings are bundled in the app (`assets/exercises`), so the Gym screens work offline. They are from **Everkinetic** by Greg Priday ([github.com/everkinetic/data](https://github.com/everkinetic/data)), licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), recoloured for the dark theme; the adapted drawings are under the same license, and the app credits them wherever they are shown. A few Everkinetic drawings missing from that repository come from [wger](https://wger.de) under CC BY-SA 3.0. A drawing is only used when it shows the same movement as the exercise; the rest (mostly bodyweight, glute and mobility moves) use Vyana's own figure drawings, defined as poses in `src/data/exerciseFigures.ts` and drawn with react-native-svg. Workout plan covers are [Unsplash](https://unsplash.com/license) photos, bundled in `assets/plan-covers`. To rebuild the drawings, clone the Everkinetic repo and run `python3 -I scripts/exercise-images/build_exercise_images.py <everkinetic>/dist .` (needs ffmpeg and curl).

---

## 🤝 Contributing

Contributions are welcome! Feel free to:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📄 License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.

---

## 👨‍💻 Author

**Sattwik Sarkar**

- GitHub: [@Sattwik999](https://github.com/Sattwik999)

---

<p align="center">
  <i>Built with ❤️ for a healthier, more accessible world.</i>
</p>
