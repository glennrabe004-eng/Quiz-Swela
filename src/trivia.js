import { t, getLang } from "./i18n.js";

/**
 * Multilingual Philippine Daily Trivia Database
 * Supports Filipino (tl), English (en), Spanish (es), Japanese (ja), Korean (ko), Chinese (zh), French (fr), German (de)
 */
export const TRIVIA_DATABASE = [
    // 1. Independence Day
    {
        id: "independence_day",
        icon: "🇵🇭",
        category: {
            tl: "Kasaysayan (History)",
            en: "Kasaysayan (History)",
            es: "Historia (Kasaysayan)",
            ja: "歴史 (Kasaysayan)",
            ko: "역사 (Kasaysayan)",
            zh: "历史 (Kasaysayan)",
            fr: "Histoire (Kasaysayan)",
            de: "Geschichte (Kasaysayan)"
        },
        question: {
            tl: "Kailan at saan idineklara ang Kasarinlan ng Republika ng Pilipinas?",
            en: "When and where was the Independence of the Republic of the Philippines declared?",
            es: "¿Cuándo y dónde se declaró la Independencia de la República de Filipinas?",
            ja: "フィリピン共和国の独立はいつ、どこで宣言されましたか？",
            ko: "필리핀 공화국의 독립은 언제, 어디서 선언되었습니까?",
            zh: "菲律宾共和国的独立是何时何地宣布的？",
            fr: "Quand et où l'indépendance de la République des Philippines a-t-elle été déclarée ?",
            de: "Wann und wo wurde die Unabhängigkeit der Republik der Philippinen erklärt?"
        },
        answer: {
            tl: "Hunyo 12, 1898 sa Kawit, Cavite",
            en: "June 12, 1898 in Kawit, Cavite",
            es: "12 de junio de 1898 en Kawit, Cavite",
            ja: "1898年6月12日、カヴィテ州カウィト",
            ko: "1898년 6월 12일 카비테주 카윗",
            zh: "1898年6月12日 于甲米地省卡维特",
            fr: "12 juin 1898 à Kawit, Cavite",
            de: "12. Juni 1898 in Kawit, Cavite"
        },
        fact: {
            tl: "Sa araw na ito unang iwinagayway ang Pambansang Watawat ng Pilipinas habang tinutugtog ang Lupang Hinirang.",
            en: "On this day, the National Flag of the Philippines was first unfurled while Lupang Hinirang was played.",
            es: "En este día se izó por primera vez la Bandera Nacional de Filipinas mientras se tocaba el Lupang Hinirang.",
            ja: "この日、国歌「ルパン・ヒニラン」が演奏される中、フィリピン国旗が初めて掲揚されました。",
            ko: "이날 국가 '루팡 히니랑'이 연주되는 가운데 필리핀 국기가 처음으로 게양되었습니다.",
            zh: "在这一天，伴随着国歌《Lupang Hinirang》的演奏，菲律宾国旗首次升起。",
            fr: "Ce jour-là, le drapeau national des Philippines a été hissé pour la première fois au son de l'hymne national Lupang Hinirang.",
            de: "An diesem Tag wurde die Nationalflagge der Philippinen zum ersten Mal entfaltet, während Lupang Hinirang gespielt wurde."
        }
    },
    // 2. Jose Rizal
    {
        id: "jose_rizal",
        icon: "📜",
        category: {
            tl: "Kasaysayan (History)",
            en: "Kasaysayan (History)",
            es: "Historia (Kasaysayan)",
            ja: "歴史 (Kasaysayan)",
            ko: "역사 (Kasaysayan)",
            zh: "历史 (Kasaysayan)",
            fr: "Histoire (Kasaysayan)",
            de: "Geschichte (Kasaysayan)"
        },
        question: {
            tl: "Sino ang kinikilalang Pambansang Bayani ng Pilipinas na nagsulat ng Noli Me Tangere at El Filibusterismo?",
            en: "Who is the National Hero of the Philippines who wrote Noli Me Tangere and El Filibusterismo?",
            es: "¿Quién es el Héroe Nacional de Filipinas que escribió Noli Me Tangere y El Filibusterismo?",
            ja: "「ノリ・メ・タンゲレ」と「エル・フィリブステリスモ」を執筆したフィリピンの国家英雄は誰ですか？",
            ko: "Noli Me Tangere와 El Filibusterismo를 집필한 필리핀의 국민 영웅은 누구인가요?",
            zh: "谁是撰写《不许犯我》和《颠覆者》的菲律宾民族英雄？",
            fr: "Qui est le héros national des Philippines qui a écrit Noli Me Tangere et El Filibusterismo ?",
            de: "Wer ist der Nationalheld der Philippinen, der Noli Me Tangere und El Filibusterismo schrieb?"
        },
        answer: {
            tl: "Dr. Jose Rizal",
            en: "Dr. Jose Rizal",
            es: "Dr. José Rizal",
            ja: "ホセ・リサール博士 (Dr. Jose Rizal)",
            ko: "호세 리살 박사 (Dr. Jose Rizal)",
            zh: "黎刹博士 (Dr. Jose Rizal)",
            fr: "Dr. Jose Rizal",
            de: "Dr. Jose Rizal"
        },
        fact: {
            tl: "Isinulat niya ang Noli Me Tangere habang nasa Europa noong 1887 upang ipamulat ang kababayan sa katarungan.",
            en: "He wrote Noli Me Tangere while in Europe in 1887 to inspire justice and national consciousness.",
            es: "Escribió Noli Me Tangere mientras estaba en Europa en 1887 para inspirar justicia y conciencia nacional.",
            ja: "彼は1887年にヨーロッパ滞在中に「ノリ・メ・タンゲレ」を執筆し、国民の正義感を呼び覚ましました。",
            ko: "그는 1887년 유럽에 머물며 국민들에게 정의감을 일깨우기 위해 Noli Me Tangere를 집필했습니다.",
            zh: "他于1887年在欧洲创作了《不许犯我》，旨在唤醒同胞追求正义与自由。",
            fr: "Il a écrit Noli Me Tangere en Europe en 1887 pour éveiller la conscience nationale et la justice.",
            de: "Er schrieb Noli Me Tangere 1887 in Europa, um das Nationalbewusstsein seiner Landsleute zu wecken."
        }
    },
    // 3. Mayon Volcano
    {
        id: "mayon_volcano",
        icon: "🌋",
        category: {
            tl: "Agham (Science)",
            en: "Agham (Science)",
            es: "Ciencia (Agham)",
            ja: "科学 (Agham)",
            ko: "과학 (Agham)",
            zh: "科学 (Agham)",
            fr: "Science (Agham)",
            de: "Wissenschaft (Agham)"
        },
        question: {
            tl: "Anong sikat na bulkan sa Albay ang kilala sa buong mundo sa taglay nitong perpektong hugis kono?",
            en: "Which famous volcano in Albay is world-renowned for its perfect cone shape?",
            es: "¿Qué famoso volcán en Albay es mundialmente conocido por su forma de cono perfecto?",
            ja: "アルバイ州にある、完璧な円錐形で世界的に有名な火山は何ですか？",
            ko: "알바이주에 위치하며 완벽한 원깔콘 모양으로 세계적으로 유명한 화산은 무엇인가요?",
            zh: "阿尔拜省哪座著名的火山以其完美的圆锥形状闻名于世？",
            fr: "Quel célèbre volcan d'Albay est mondialement connu pour sa forme de cône parfait ?",
            de: "Welcher berühmte Vulkan in Albay ist für seine perfekte Kegelform weltweit bekannt?"
        },
        answer: {
            tl: "Bulkan ng Mayon (Mayon Volcano)",
            en: "Mayon Volcano",
            es: "Volcán Mayon",
            ja: "マヨン火山 (Mayon Volcano)",
            ko: "마욘 화산 (Mayon Volcano)",
            zh: "马荣火山 (Mayon Volcano)",
            fr: "Volcan Mayon",
            de: "Mayon Vulkan"
        },
        fact: {
            tl: "Ang Mayon ang pinaka-aktibong bulkan sa Pilipinas na may higit 50 na pagsabog sa nakalipas na 400 taon.",
            en: "Mayon is the most active volcano in the Philippines, with over 50 eruptions recorded in the last 400 years.",
            es: "El Mayon es el volcán más activo de Filipinas, con más de 50 erupciones registradas en los últimos 400 años.",
            ja: "マヨンはフィリピンで最も活発な火山で、過去400年間に50回以上の噴火が記録されています。",
            ko: "마욘은 지난 400년 동안 50회 이상의 분출이 기록된 필리핀에서 가장 활발한 화산입니다.",
            zh: "马荣火山是菲律宾最活跃的火山，在过去400年中记录了50多次喷发。",
            fr: "Le Mayon est le volcan le plus actif des Philippines, avec plus de 50 éruptions au cours des 400 dernières années.",
            de: "Mayon ist der aktivste Vulkan der Philippinen mit über 50 Eruptionen in den letzten 400 Jahren."
        }
    },
    // 4. Philippine Islands Count
    {
        id: "islands_count",
        icon: "🏝️",
        category: {
            tl: "Matematika (Math)",
            en: "Matematika (Math)",
            es: "Matemáticas (Matematika)",
            ja: "数学・地理 (Math)",
            ko: "수학·지리 (Math)",
            zh: "数学·地理 (Math)",
            fr: "Mathématiques (Math)",
            de: "Mathematik (Math)"
        },
        question: {
            tl: "Ilang pulo o isla ang bumubuo sa kapuluan ng Pilipinas kapag low tide?",
            en: "How many islands make up the Philippine archipelago during low tide?",
            es: "¿Cuántas islas forman el archipiélago de Filipinas durante la marea baja?",
            ja: "干潮時、フィリピン諸島は全部でいくつかの島で構成されていますか？",
            ko: "썰물 때 필리핀 제도는 총 몇 개의 섬으로 이루어져 있나요?",
            zh: "退潮时，菲律宾群岛共有多少个岛屿？",
            fr: "Combien d'îles composent l'archipel des Philippines à marée basse ?",
            de: "Wie viele Inseln bilden das philippinische Archipel bei Ebbe?"
        },
        answer: {
            tl: "7,641 pulo",
            en: "7,641 islands",
            es: "7.641 islas",
            ja: "7,641 島",
            ko: "7,641개 섬",
            zh: "7,641 个岛屿",
            fr: "7 641 îles",
            de: "7.641 Inseln"
        },
        fact: {
            tl: "Noong 2016, nadagdagan ng higit 500 na bagong nadiskubreng pulo ang dating tinantyang 7,107 na pulo!",
            en: "In 2016, over 500 newly discovered islands were added to the previous count of 7,107!",
            es: "¡En 2016, se añadieron más de 500 islas recién descubiertas al recuento anterior de 7.107!",
            ja: "2016年、従来の7,107島に加えて、500以上の新発見の島が追加されました！",
            ko: "2016년 기존 7,107개에서 500개 이상의 새로 발견된 섬이 추가되었습니다!",
            zh: "2016年，在之前7107个岛屿的基础上又新增了500多个新发现的岛屿！",
            fr: "En 2016, plus de 500 îles nouvellement découvertes ont été ajoutées aux 7 107 précédentes !",
            de: "2016 wurden über 500 neu entdeckte Inseln zur bisherigen Zahl von 7.107 hinzugefügt!"
        }
    }
];

/**
 * Get item localization based on active app language
 */
export function getLocalizedTrivia(item) {
    if (!item) return null;
    const lang = getLang();

    const getField = (field) => {
        if (!field) return "";
        if (typeof field === "string") return field;
        return field[lang] || field.tl || field.en || Object.values(field)[0] || "";
    };

    return {
        id: item.id,
        icon: item.icon || "🇵🇭",
        category: getField(item.category),
        question: getField(item.question),
        answer: getField(item.answer),
        fact: getField(item.fact)
    };
}

/**
 * Get one random trivia item per 24 hours
 */
export function getRandomDailyTrivia() {
    const lastTriviaIndex = localStorage.getItem("quizswela_random_trivia_index");
    const lastTriviaTime = parseInt(localStorage.getItem("quizswela_last_trivia_timestamp") || "0", 10);
    const now = Date.now();

    if (lastTriviaIndex !== null && (now - lastTriviaTime) < 24 * 60 * 60 * 1000) {
        const idx = parseInt(lastTriviaIndex, 10);
        if (TRIVIA_DATABASE[idx]) return TRIVIA_DATABASE[idx];
    }

    const randomIndex = Math.floor(Math.random() * TRIVIA_DATABASE.length);
    localStorage.setItem("quizswela_random_trivia_index", randomIndex.toString());
    localStorage.setItem("quizswela_last_trivia_timestamp", now.toString());
    return TRIVIA_DATABASE[randomIndex];
}

export function shouldShowDailyTrivia() {
    const lastTriviaTime = parseInt(localStorage.getItem("quizswela_last_trivia_timestamp") || "0", 10);
    const now = Date.now();
    return (now - lastTriviaTime) >= 24 * 60 * 60 * 1000;
}

export function markTriviaShownToday() {
    const todayStr = new Date().toISOString().split('T')[0];
    localStorage.setItem("quizswela_last_trivia_date", todayStr);
    localStorage.setItem("quizswela_last_trivia_timestamp", Date.now().toString());
}

/**
 * Display daily trivia modal with full localization support across all text fields
 */
export function showDailyTriviaModal({ forceShow = false, onClose } = {}) {
    if (!forceShow && !shouldShowDailyTrivia()) return;

    const rawItem = getRandomDailyTrivia();
    const item = getLocalizedTrivia(rawItem);
    if (!item) return;

    document.getElementById("daily-trivia-modal")?.remove();

    const modal = document.createElement("div");
    modal.id = "daily-trivia-modal";
    modal.className = "trivia-overlay";

    modal.innerHTML = `
    <div class="trivia-card animate-fade-in border border-blue-500/20 max-w-lg">
      <button class="trivia-close cursor-pointer" id="close-trivia-btn" title="${t("close") || "Isara"}">✕</button>

      <div class="text-xs font-black uppercase text-slate-400 tracking-widest mb-3">
        ${t("dailyTriviaHeader") || "🇵🇭 Daily Philippine Trivia (24h Random Rotation)"}
      </div>

      <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 font-extrabold text-xs mb-3">
        <span>${item.icon}</span>
        <span>${item.category}</span>
      </div>

      <h3 class="font-extrabold text-base sm:text-lg text-slate-900 dark:text-white leading-snug mb-3">
        ${item.question}
      </h3>

      <div class="my-3 p-4 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-slate-900 dark:text-white text-left animate-fade-in">
        <div class="text-[11px] font-extrabold uppercase text-quizlet-blue dark:text-blue-400 tracking-wider mb-1">
          ${t("triviaAnswerPrefix") || "Sagot:"}
        </div>
        <div class="font-extrabold text-base text-slate-900 dark:text-white mb-1 shadow-sm">${item.answer}</div>
        <div class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">${item.fact}</div>
      </div>

      <div class="flex items-center justify-center mt-5">
        <button id="dismiss-trivia-btn" class="w-full bg-quizlet-blue text-white font-extrabold text-sm px-6 py-3 rounded-xl hover:bg-quizlet-hover active:scale-95 transition-all shadow-md cursor-pointer">
          ${t("triviaGotItBtn") || "Salamat, Nakuha Ko! 👍"}
        </button>
      </div>
    </div>
  `;

    const closeModal = () => {
        modal.classList.add("opacity-0");
        setTimeout(() => {
            modal.remove();
            if (typeof onClose === "function") onClose();
        }, 200);
    };

    document.body.appendChild(modal);
    markTriviaShownToday();

    document.getElementById("close-trivia-btn")?.addEventListener("click", closeModal);
    document.getElementById("dismiss-trivia-btn")?.addEventListener("click", closeModal);
}


