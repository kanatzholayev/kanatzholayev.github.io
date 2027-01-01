// The page itself is written in English. Strings without a translation stay as they are.
// The label typeface has no "ә", so the Kazakh labels avoid it.
// Notes keep the language they were written in.
const TEXTS = {
  en: {},
  ru: {
    "Kanat Zholayev": "Канат Жолаев",
    "Full-stack developer": "Full-stack разработчик",
    "Astana": "Астана",
    "I build web products from the interface to the database. Outside of work I make":
      "Делаю веб-продукты от интерфейса до базы данных. В свободное время пишу",
    "music": "музыку",
    "CV": "Резюме",
    "Email": "Почта",
    "Latest": "Последнее",
    "View all": "Смотреть всё",
    "Home": "На главную",
    "Everything": "Всё сразу",
    "Notes": "Заметки",
    "Projects": "Проекты",
    "State Philharmonic": "Госфилармония",
    "More on GitHub": "Ещё на GitHub",
  },
  kk: {
    "Kanat Zholayev": "Қанат Жолаев",
    "Full-stack developer": "Full-stack бағдарламашы",
    "Astana": "Астана",
    "I build web products from the interface to the database. Outside of work I make":
      "Интерфейстен дерекқорға дейін веб-өнімдер жасаймын. Бос уақытымда айналысатыным –",
    "music": "музыка",
    "CV": "Түйіндеме",
    "Email": "Пошта",
    "Latest": "Соңғылары",
    "View all": "Толық тізім",
    "Home": "Басты бет",
    "Everything": "Барлығы",
    "Notes": "Жазбалар",
    "Projects": "Жобалар",
    "State Philharmonic": "Филармония",
    "More on GitHub": "GitHub-та тағы",
  },
};

const STORAGE = "language";

function remembered() {
  try {
    return localStorage.getItem(STORAGE);
  } catch {
    return null;
  }
}

function remember(language) {
  try {
    localStorage.setItem(STORAGE, language);
  } catch {
    // Private windows may refuse storage. The choice then lasts until the page closes.
  }
}

const translate = text => TEXTS[document.documentElement.lang][text] ?? text;

// Every piece of text on the page, with the spaces around it kept apart.
function pieces() {
  const walker = document.createTreeWalker(document.querySelector("main"), NodeFilter.SHOW_TEXT);
  const found = [];
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const [, before, text, after] = node.data.match(/^(\s*)(.*?)(\s*)$/s);
    if (text) found.push({ node, before, text, after });
  }
  return found;
}

// Shows the saved language, or the first one the browser asks for, and wires up the switch.
export function setupLanguages() {
  const buttons = [...document.querySelectorAll(".languages button")];
  const texts = pieces(), title = document.title;

  function show(language) {
    document.documentElement.lang = language;
    for (const { node, before, text, after } of texts) node.data = before + translate(text) + after;
    document.title = document.querySelector(`h1 > [lang="${language}"]`)?.textContent ?? translate(title);
    for (const button of buttons) button.setAttribute("aria-pressed", button.lang === language);
  }

  for (const button of buttons) {
    button.addEventListener("click", () => {
      remember(button.lang);
      show(button.lang);
    });
  }
  const wanted = [remembered(), ...navigator.languages.map(tag => tag.slice(0, 2))];
  show(wanted.find(language => Object.hasOwn(TEXTS, language)) ?? "en");
}
