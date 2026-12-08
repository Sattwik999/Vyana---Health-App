To enable FitBuddy chat and voice input, add your Groq API key to a `.env` file at the project root (get one at https://console.groq.com/keys):

EXPO_PUBLIC_GROQ_API_KEY=your_groq_api_key_here

Optionally, add a Hugging Face key as a fallback for when Groq fails:

EXPO_PUBLIC_HF_API_KEY=your_hugging_face_access_token_here

Then restart Expo with a cleared cache if needed:

npm run start -- --clear
