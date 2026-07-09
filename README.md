<p align="center">
  <img src="assets/logofinal.png" alt="Vyana Health Logo" width="120" height="120" style="border-radius: 20px;" />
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
  <img src="https://img.shields.io/badge/Llama_3-AI_Powered-FF6F00?logo=meta&logoColor=white" alt="Llama 3" />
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
| 🚶 **Step Tracking** | Real-time hardware step data via Android Health Connect SDK with 15-second polling intervals |
| 🤖 **AI Health Assistant** | Context-aware chatbot powered by Meta Llama 3 (via Hugging Face) that reads your local data to give personalized advice |
| 🧘 **Guided Meditation** | Timed breathing sessions (4-4-6 cycle), ambient OM audio, animated pulsing orb, post-session mood logging |
| 🧘‍♀️ **Yoga Room** | Age/weight-based yoga plan generator with pose-by-pose timer, 3 focus modes (flexibility/strength/relaxation) |
| 💪 **Gym & Workouts** | Exercise catalog, custom workout plan creation, saved workout routines, pre-built plans |
| 🍽️ **Nutrition Tracking** | Meal logging with protein/calorie tracking, daily summaries, goal progress |
| 😴 **Sleep Tracking** | Manual sleep logging with daily totals and goal tracking |
| ✅ **Daily Routines** | Task management with morning/afternoon/evening categories, drag-and-drop reordering |
| ⏱️ **Pomodoro Timer** | Built-in focus timer for productivity |
| 👤 **Onboarding & Profile** | Multi-step setup (demographics, goals), profile photo support, editable goals |

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────┐
│                     React Native UI                       │
│        (React Native Paper + Custom Glass TabBar)         │
├─────────────────────────────────────────────────────────┤
│                   State Management                        │
│              Zustand Stores (User, Goals)                 │
├──────────────┬──────────────┬───────────────────────────┤
│  Health      │   AI Layer   │   Weather Service          │
│  Connect SDK │  HuggingFace │   Open-Meteo (free)        │
│  (Steps,     │  Llama 3     │   + expo-location          │
│   Calories,  │  (context-   │                            │
│   Distance)  │   aware)     │                            │
├──────────────┴──────────────┴───────────────────────────┤
│              SQLite (expo-sqlite, WAL mode)               │
│  ┌──────────┐ ┌────────┐ ┌──────────┐ ┌─────────────┐  │
│  │UserProfile│ │DailyMet│ │MealLog   │ │MeditationLog│  │
│  │          │ │rics    │ │SleepLog  │ │ChatHistory  │  │
│  └──────────┘ └────────┘ └──────────┘ └─────────────┘  │
└─────────────────────────────────────────────────────────┘
```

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
| **AI/LLM** | Hugging Face Inference API — Meta Llama 3 8B / Llama 3.2 1B |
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
- **Free AI** — Hugging Face free-tier inference with Llama 3 (model fallback + retry logic)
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

# Create environment file
cp .env.example .env
# Add your Hugging Face API key:
# EXPO_PUBLIC_HF_API_KEY=your_key_here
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
| `EXPO_PUBLIC_HF_API_KEY` | Hugging Face API key for AI chat | Yes (for AI features) |

> 💡 Get a free API key at [huggingface.co/settings/tokens](https://huggingface.co/settings/tokens)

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
│   ├── huggingface.ts        # LLM API with fallback/retry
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
The AI service tries **Llama 3 8B** first, then falls back to **Llama 3.2 1B** if quota/rate limits are hit. Each model attempt includes a retry with backoff for 429/503 errors.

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
