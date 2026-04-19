import { GoogleGenAI, Type, Modality } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

export const generateSpeech = async (text: string) => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: `Read this in a calm, mentor-like tone: ${text}` }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    return base64Audio;
  } catch (error) {
    console.error("Gemini TTS Error:", error);
    throw error;
  }
};

export const generateScenario = async (interests: string[], mindset: string, language: 'English' | 'Hinglish', isChallenge: boolean = false, selectedTopic?: string) => {
  const languageInstruction = language === 'Hinglish' 
    ? "STRICT: Use Hinglish (Hindi + English mix). Write like a typical Indian mentor speaks. Use Romanized Hindi (Hindi words in English script) for the majority of the conversational parts. Example: 'Aaj hum trading ke baare mein baat karenge' instead of 'Today we will talk about trading'. Mix in English technical terms naturally." 
    : "Use simple English.";

  // Strict difficulty mapping based on mindset
  const difficultyMap: Record<string, string> = {
    "Explorer": "Basic/Beginner level. Focus on fundamental concepts, clear guidance, and low-stakes decisions.",
    "Builder": "Intermediate level. Focus on practical application, project-based challenges, and moderate complexity.",
    "Warrior": "Advanced/Expert level. High-pressure situations, complex variables, high stakes, and requires deep strategic thinking."
  };

  const difficultyInstruction = isChallenge 
    ? "EXTREME/ELITE level. This is a Daily Challenge. It MUST be significantly harder than a normal scenario. Include complex variables, unexpected twists, and high-pressure decision making. Test the user's limits."
    : (difficultyMap[mindset] || "Intermediate level.");

  const topicContext = selectedTopic ? `The scenario should be specifically about: ${selectedTopic}.` : "";

  const prompt = `Generate a real-world learning scenario for a user interested in ${interests.join(", ")}.
  Mindset Level: ${mindset}
  ${topicContext}
  ${languageInstruction}
  Difficulty Setting: ${difficultyInstruction}
  
  STRICT RULES:
  1. Use very simple words. No complex jargon. Explain things like I am 15.
  2. The scenario MUST match the difficulty level of the '${mindset}' mindset.
  3. The scenario should be interactive and present a challenge related to their interests (${interests.join(", ")}). 
  Return the scenario in JSON format with a title, description, and an initial question.`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-flash-latest",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            description: { type: Type.STRING },
            initialQuestion: { type: Type.STRING }
          },
          required: ["title", "description", "initialQuestion"]
        }
      }
    });

    return JSON.parse(response.text);
  } catch (error) {
    console.error("Gemini generateScenario Error:", error);
    throw error;
  }
};

export const generateScenarioChoices = async (interests: string[], mindset: string, language: 'English' | 'Hinglish', isChallenge: boolean = false) => {
  const languageInstruction = language === 'Hinglish' 
    ? "STRICT: Use Hinglish (Hindi + English mix). Ensure the output is in Romanized Hindi (Hinglish) mixed with English. For example: 'Aapka trading setup ready hai' instead of 'Your trading setup is ready'. The descriptions MUST be in Hinglish." 
    : "Use simple English.";

  const typeContext = isChallenge ? "Daily Challenge" : "Practice Scenario";

  const prompt = `Generate 3 diverse ${typeContext} topics for a user who has selected these interests: ${interests.join(", ")}.
  The user's mindset level is: ${mindset}.
  ${isChallenge ? "STRICT: These are Daily Challenges. They MUST be 'Hardcore' or 'Expert' level, significantly more difficult than regular practice scenarios. Focus on high-stakes, complex situations." : ""}
  
  STRICT RULES:
  1. Each choice MUST correspond to one of the user's interests. 
  2. If the user has multiple interests (e.g., Trading, Coding, Entrepreneurship), provide choices from different categories.
  3. The difficulty of the topics MUST match the ${isChallenge ? "'Expert/Elite'" : `'${mindset}'`} mindset level.
  4. ${languageInstruction}
  5. Each topic should be a short, catchy title and a brief 1-sentence description of the challenge.
  
  Return in JSON format as an array of objects with 'id', 'title', and 'description'.`;

  const response = await ai.models.generateContent({
    model: "gemini-flash-latest",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            title: { type: Type.STRING },
            description: { type: Type.STRING }
          },
          required: ["id", "title", "description"]
        }
      }
    }
  });

  return JSON.parse(response.text);
};

export const evaluateResponse = async (scenario: string, question: string, userResponse: string, language: 'English' | 'Hinglish', interests: string[] = ["General"]) => {
  const languageInstruction = language === 'Hinglish' 
    ? "STRICT: Use Hinglish (Hindi + English mix). Respond in Romanized Hindi mixed with English. Use a natural, conversational Hinglish tone like a friendly Indian coach. Example: 'Bilkul sahi pakde ho!' or 'Thoda dhyan se socho'." 
    : "Use simple English.";

  const prompt = `Act as an advanced mentor in ${interests.join(", ")}.
  Scenario: ${scenario}
  Current Question: ${question}
  User's Answer: ${userResponse}

  Instructions:
  1. Acknowledge what the user did correctly in their answer (be specific, e.g., "good risk management", "nice patience on pullback").
  2. Evaluate the user's response. ${languageInstruction}
  3. STRICT RULE: Use very simple words. Explain like I am 15. No complex jargon.
  4. DO NOT ask "what will you do next" in the same scenario.
  5. Instead, slightly modify the situation and ask a new question.
     - Rules for modification: Change market behavior (e.g., deeper pullback, no reaction, fake breakout) OR introduce liquidity events (e.g., sweep, equal highs/lows) OR change volatility (slow market vs impulsive move).
     - The new question must be slightly confusing but realistic, forcing deeper thinking. It must not repeat the user's exact situation.
  6. If the user is not doing well (low score/wrong logic), mark their weak points specifically, provide the correct answer/explanation, and suggest how to improve.
  7. Provide feedback, a friendly explanation, and assign XP (0-30).
  8. Identify if this shows a strength or weakness in a specific area (e.g., Risk Management, Liquidity, Market Structure).

  Return in JSON format.`;

  const response = await ai.models.generateContent({
    model: "gemini-flash-latest",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          feedback: { type: Type.STRING, description: "Acknowledgment of what was correct + general feedback" },
          explanation: { type: Type.STRING, description: "Detailed explanation of the logic" },
          nextQuestion: { type: Type.STRING, description: "The new modified situation and question" },
          xp: { type: Type.NUMBER },
          area: { type: Type.STRING },
          isStrength: { type: Type.BOOLEAN },
          strengthTag: { 
            type: Type.STRING, 
            description: "A short positive tag like 'Best in Marketing'" 
          },
          improvementTag: { 
            type: Type.STRING, 
            description: "A short constructive tag like 'Improving Risk Management'" 
          },
          weakPoints: { 
            type: Type.ARRAY, 
            items: { type: Type.STRING },
            description: "Specific weak points if user is struggling"
          },
          correctAnswer: { 
            type: Type.STRING, 
            description: "The correct answer/logic if user is struggling" 
          },
          isCorrect: {
            type: Type.BOOLEAN,
            description: "Whether the user's answer was logically correct and followed good trading principles"
          }
        },
        required: ["feedback", "explanation", "nextQuestion", "xp", "area", "isStrength", "strengthTag", "improvementTag", "isCorrect"]
      }
    }
  });

  return JSON.parse(response.text);
};

export const analyzeImage = async (base64Image: string, mimeType: string) => {
  const response = await ai.models.generateContent({
    model: "gemini-flash-latest",
    contents: {
      parts: [
        { inlineData: { data: base64Image, mimeType } },
        { text: "Analyze this image for mistakes and provide step-by-step feedback for improvement." }
      ]
    }
  });

  return response.text;
};

export const optimizePost = async (content: string, type: 'post' | 'swip') => {
  const prompt = `Post Content: ${content}\nType: ${type}\n
  Optimize this content for Nexora AI. 
  1. Improve caption clarity.
  2. Suggest 3-5 relevant hashtags.
  3. Detect the topic category (e.g., Trading, Entrepreneurship, Coding).
  Return in JSON format.`;

  const response = await ai.models.generateContent({
    model: "gemini-flash-latest",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          optimizedCaption: { type: Type.STRING },
          suggestedHashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
          category: { type: Type.STRING }
        },
        required: ["optimizedCaption", "suggestedHashtags", "category"]
      }
    }
  });

  return JSON.parse(response.text);
};

export const generateContentIdeas = async (interests: string[], pastPerformance?: string) => {
  const prompt = `User Interests: ${interests.join(", ")}\nPast Performance: ${pastPerformance || "New Creator"}\n
  Suggest 3-5 viral content ideas (posts or swips) for Nexora AI.
  For each idea, provide:
  1. A catchy caption.
  2. 3-5 hashtags.
  3. Suggested posting time (e.g., 6:00 PM).
  4. Expected engagement score (0-100).
  5. Category.
  Return in JSON format as an array of objects.`;

  const response = await ai.models.generateContent({
    model: "gemini-flash-latest",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            caption: { type: Type.STRING },
            hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
            postingTime: { type: Type.STRING },
            expectedEngagement: { type: Type.NUMBER },
            category: { type: Type.STRING }
          },
          required: ["caption", "hashtags", "postingTime", "expectedEngagement", "category"]
        }
      }
    }
  });

  return JSON.parse(response.text);
};

export const analyzeCreatorPerformance = async (stats: any) => {
  const prompt = `Creator Stats: ${JSON.stringify(stats)}\n
  Provide a brief AI feedback report on how to improve content performance and engagement.
  Focus on actionable advice.
  Return as a simple string.`;

  const response = await ai.models.generateContent({
    model: "gemini-flash-latest",
    contents: prompt
  });

  return response.text;
};

export const getAILesson = async (topic: string, language: 'English' | 'Hinglish', interests: string[] = ["General"]) => {
  const languageInstruction = language === 'Hinglish' 
    ? "STRICT: Use Hinglish (Hindi + English mix). Explain the concepts using Romanized Hindi mixed with English. Write like a friendly Indian teacher explaining to a student. Use phrases like 'Samajh gaye?' or 'Dhyan se suno'." 
    : "Use simple English.";

  const prompt = `Act as an advanced mentor in ${interests.join(", ")}.
  The user wants to improve on: ${topic}
  
  Instructions:
  1. Provide a clear, step-by-step lesson on this topic.
  2. Use very simple words. Explain like I am 15. No complex jargon.
  3. Include real-world examples or analogies.
  4. ${languageInstruction}
  5. Keep it concise but impactful.
  
  Return the lesson as a string.`;

  const response = await ai.models.generateContent({
    model: "gemini-flash-latest",
    contents: prompt
  });

  return response.text;
};

export const enhanceBio = async (interests: string[], mindset: string, language: 'English' | 'Hinglish') => {
  const languageInstruction = language === 'Hinglish' ? "Use Hinglish (Hindi + English mix)." : "Use English.";
  const prompt = `User Interests: ${interests.join(", ")}\nMindset: ${mindset}\n
  Generate a professional, short, and catchy bio for a profile on Nexora AI (an ambition-focused learning platform).
  Include style tags and personality tags based on their interests.
  Example output: "Disciplined price action trader | Focused on smart money concepts | Risk-managed growth 📈"
  ${languageInstruction}
  Return in JSON format with properties: bio, styleTags (array), personalityTags (array).`;

  const response = await ai.models.generateContent({
    model: "gemini-flash-latest",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          bio: { type: Type.STRING },
          styleTags: { type: Type.ARRAY, items: { type: Type.STRING } },
          personalityTags: { type: Type.ARRAY, items: { type: Type.STRING } }
        },
        required: ["bio", "styleTags", "personalityTags"]
      }
    }
  });

  return JSON.parse(response.text);
};

export const suggestUsername = async (interests: string[]) => {
  const prompt = `Interests: ${interests.join(", ")}\nSuggest 5 unique, professional, and catchy usernames for a profile on Nexora AI.
  Return in JSON format as an array of strings.`;

  const response = await ai.models.generateContent({
    model: "gemini-flash-latest",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: { type: Type.STRING }
      }
    }
  });

  return JSON.parse(response.text);
};

export const checkSecurityStrength = async (email: string, phone: string) => {
  const prompt = `Email: ${email}\nPhone: ${phone}\n
  Analyze the security strength of this account setup.
  Provide a score (0-100) and 3 actionable tips to improve security.
  Return in JSON format with properties: score, tips (array).`;

  const response = await ai.models.generateContent({
    model: "gemini-flash-latest",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          score: { type: Type.NUMBER },
          tips: { type: Type.ARRAY, items: { type: Type.STRING } }
        },
        required: ["score", "tips"]
      }
    }
  });

  return JSON.parse(response.text);
};

export const recommendPrivacySetup = async () => {
  const prompt = `Recommend a privacy setup for a professional user on a social learning app (Nexora AI).
  Explain why each setting is recommended.
  Return in JSON format with properties: visibility, showStats, hideBalance, explanation.`;

  const response = await ai.models.generateContent({
    model: "gemini-flash-latest",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          visibility: { type: Type.STRING },
          showStats: { type: Type.BOOLEAN },
          hideBalance: { type: Type.BOOLEAN },
          explanation: { type: Type.STRING }
        },
        required: ["visibility", "showStats", "hideBalance", "explanation"]
      }
    }
  });

  return JSON.parse(response.text);
};

export const improveBadges = async (badges: any[], stats: any, interests: string[] = ["General"]) => {
  const prompt = `Current Badges: ${JSON.stringify(badges)}\nStats: ${JSON.stringify(stats)}\n
  Analyze the user's performance in ${interests.join(", ")} and suggest 3 specific actions to earn more badges.
  Focus on growth, consistency, and discipline.
  Return in JSON format as an array of strings.`;

  const response = await ai.models.generateContent({
    model: "gemini-flash-latest",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: { type: Type.STRING }
      }
    }
  });

  return JSON.parse(response.text);
};

export const getLessonQuiz = async (topic: string, language: 'English' | 'Hinglish', interests: string[] = ["General"]) => {
  const languageInstruction = language === 'Hinglish' 
    ? "STRICT: Use Hinglish (Hindi + English mix). The questions and options should be in Romanized Hindi mixed with English." 
    : "Use simple English.";

  const prompt = `Act as an advanced mentor in ${interests.join(", ")}.
  The user just finished a lesson on: ${topic}
  
  Generate 3 multiple-choice questions to test their understanding.
  Each question should have 4 options and 1 correct answer.
  
  Instructions:
  1. Questions should be practical and scenario-based.
  2. Use very simple words.
  3. ${languageInstruction}
  
  Return in JSON format as an array of objects with 'question', 'options' (array of 4 strings), and 'correctIndex' (0-3).`;

  const response = await ai.models.generateContent({
    model: "gemini-flash-latest",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            question: { type: Type.STRING },
            options: { type: Type.ARRAY, items: { type: Type.STRING } },
            correctIndex: { type: Type.NUMBER }
          },
          required: ["question", "options", "correctIndex"]
        }
      }
    }
  });

  return JSON.parse(response.text);
};

export const evaluateQuizAnswer = async (topic: string, question: string, selectedOption: string, isCorrect: boolean, language: 'English' | 'Hinglish') => {
  const languageInstruction = language === 'Hinglish' 
    ? "STRICT: Use Hinglish (Hindi + English mix). Respond in Romanized Hindi mixed with English." 
    : "Use simple English.";

  const prompt = `Topic: ${topic}
  Question: ${question}
  User selected: ${selectedOption}
  Was it correct? ${isCorrect}
  
  Provide a brief (1-2 sentence) explanation of why this is correct or incorrect.
  ${languageInstruction}
  
  Return as a simple string.`;

  const response = await ai.models.generateContent({
    model: "gemini-flash-latest",
    contents: prompt
  });

  return response.text;
};
