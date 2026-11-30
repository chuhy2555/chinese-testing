const HOLD_DURATION = 2000;
const categories = {
  noun: {
    label: "名詞",
    color: "#83df57",
    choices: [
      { word: "劉紫睛", image: "2.png", side: "left" },
      { word: "丘芷晴", image: "2.png", side: "right" },
    ],
  },
  verb: {
    label: "動詞",
    color: "#ff4d53",
    choices: [
      { word: "舞獅", image: "3.png", side: "left" },
      { word: "打鼓", image: "3.png", side: "right" },
    ],
  },
};

const selections = { noun: null, verb: null };
const dialog = document.querySelector("#choice-dialog");
const choiceList = document.querySelector("#choice-list");
const previousPageButton = document.querySelector("#previous-page");
const nextPageButton = document.querySelector("#next-page");
const pageIndicator = document.querySelector("#page-indicator");
const statusMessage = document.querySelector("#status-message");
const restartButton = document.querySelector("#restart-button");
const closeDialogButton = document.querySelector("#close-dialog");
const sentence = document.querySelector("#sentence");
const voiceNote = document.querySelector("#voice-note");
const nounStep = document.querySelector("#noun-step");
const verbStep = document.querySelector("#verb-step");

let holdTimer = null;
let nextDialogTimer = null;
let heldCard = null;
let categoryHoverTimer = null;
let hoveredCategoryButton = null;
let activeCategory = null;
const pageByCategory = { noun: 0, verb: 0 };

function speakWord(word) {
  if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
    voiceNote.hidden = false;
    voiceNote.textContent = "這個瀏覽器未能提供語音朗讀，請確認裝置的語音功能。";
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(word);
  utterance.lang = "zh-HK";
  utterance.rate = 0.82;
  const cantoneseVoice = window.speechSynthesis
    .getVoices()
    .find((voice) => voice.lang.toLowerCase() === "zh-hk");

  if (cantoneseVoice) {
    utterance.voice = cantoneseVoice;
  }

  voiceNote.hidden = true;
  window.speechSynthesis.speak(utterance);
}

function updateBoard() {
  for (const categoryName of Object.keys(categories)) {
    const categoryButton = document.querySelector(`#${categoryName}-category`);
    const wordContainer = document.querySelector(`#${categoryName}-word`);
    const choice = selections[categoryName];

    categoryButton.disabled = Boolean(choice);
    categoryButton.setAttribute("aria-pressed", String(Boolean(choice)));
    categoryButton.classList.toggle("has-selection", Boolean(choice));

    if (choice) {
      wordContainer.style.backgroundImage = `url("${choice.image}")`;
      wordContainer.style.backgroundSize = choice.side ? "auto 100%" : "contain";
      wordContainer.style.backgroundPosition =
        choice.side === "right"
          ? "right center"
          : choice.side === "left"
            ? "left center"
            : "center";
      wordContainer.setAttribute("aria-label", choice.word);
    } else {
      wordContainer.style.backgroundImage = "none";
      wordContainer.style.backgroundSize = "contain";
      wordContainer.removeAttribute("aria-label");
    }
  }

  nounStep.classList.toggle("is-complete", Boolean(selections.noun));
  verbStep.classList.toggle("is-complete", Boolean(selections.verb));

  if (selections.noun && selections.verb) {
    statusMessage.textContent = "完成！你選了「" + selections.noun.word +
      "」和「" + selections.verb.word + "」。";
    sentence.textContent = `${selections.noun.word} ${selections.verb.word}`;
    sentence.hidden = false;
    restartButton.hidden = false;
    return;
  }

  sentence.hidden = true;
  restartButton.hidden = true;
}

function clearHold() {
  window.clearTimeout(holdTimer);
  holdTimer = null;
  if (heldCard) {
    heldCard.classList.remove("is-holding");
    heldCard = null;
  }
}

function clearCategoryHover() {
  window.clearTimeout(categoryHoverTimer);
  categoryHoverTimer = null;
  if (hoveredCategoryButton) {
    hoveredCategoryButton.classList.remove("is-holding");
    hoveredCategoryButton = null;
  }
}

function startCategoryHover(button) {
  const categoryName = button.dataset.category;
  if (selections[categoryName] || dialog.open) {
    return;
  }

  clearCategoryHover();
  hoveredCategoryButton = button;
  button.classList.add("is-holding");
  categoryHoverTimer = window.setTimeout(() => {
    categoryHoverTimer = null;
    button.classList.remove("is-holding");
    hoveredCategoryButton = null;
    if (!selections[categoryName] && !dialog.open) {
      openChoices(categoryName);
    }
  }, HOLD_DURATION);
}

function chooseWord(categoryName, choice) {
  clearHold();
  selections[categoryName] = choice;
  updateBoard();
  speakWord(choice.word);
  dialog.close();
  activeCategory = null;

  if (selections.noun && selections.verb) {
    return;
  }

  const nextCategory = selections.noun ? "verb" : "noun";
  statusMessage.textContent = `已選擇「${choice.word}」，接著選${categories[nextCategory].label}。`;
  nextDialogTimer = window.setTimeout(() => openChoices(nextCategory), 850);
}

function startHold(card, categoryName, choice) {
  if (heldCard === card || selections[categoryName]) {
    return;
  }

  clearHold();
  heldCard = card;
  card.classList.add("is-holding");
  holdTimer = window.setTimeout(
    () => chooseWord(categoryName, choice),
    HOLD_DURATION,
  );
}

function openChoices(categoryName) {
  window.clearTimeout(nextDialogTimer);
  nextDialogTimer = null;
  clearCategoryHover();
  clearHold();
  activeCategory = categoryName;
  const category = categories[categoryName];
  if (category.choices.length < 2) {
    throw new Error(`至少需要兩張${category.label}詞卡才能開始遊戲。`);
  }

  document.querySelector("#dialog-eyebrow").textContent =
    `${category.label} · 二選一`;
  document.querySelector("#dialog-title").textContent =
    `選一張${category.label}詞卡`;
  document.querySelector("#dialog-hint").textContent =
    `將鼠標移到詞卡上，停留兩秒聽粵語讀音並完成選擇。`;

  renderChoicePage(categoryName);

  if (!dialog.open) {
    dialog.showModal();
    document.querySelector("#dialog-title").focus();
  }
}

function renderChoicePage(categoryName) {
  clearHold();
  const category = categories[categoryName];
  const pageCount = Math.ceil(category.choices.length / 2);
  const page = Math.min(pageByCategory[categoryName], pageCount - 1);
  pageByCategory[categoryName] = page;
  const start = page * 2;
  const pageChoices = category.choices.slice(start, start + 2);
  if (pageChoices.length === 1 && start > 0) {
    pageChoices.unshift(category.choices[start - 1]);
  }

  choiceList.replaceChildren();
  for (const choice of pageChoices) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "choice-card";
    card.setAttribute("aria-label", `選擇${choice.word}，停留兩秒確認`);
    card.setAttribute("aria-keyshortcuts", "Enter Space");
    if (choice.side) {
      card.dataset.side = choice.side;
    }
    card.style.backgroundImage = `url("${choice.image}")`;
    card.style.backgroundSize = choice.side ? "auto 100%" : "contain";
    card.style.setProperty("--choice-color", category.color);
    card.addEventListener("pointerenter", () =>
      startHold(card, categoryName, choice),
    );
    card.addEventListener("pointerleave", clearHold);
    card.addEventListener("focus", () =>
      startHold(card, categoryName, choice),
    );
    card.addEventListener("blur", clearHold);
    card.addEventListener("click", () =>
      startHold(card, categoryName, choice),
    );
    choiceList.append(card);
  }

  previousPageButton.disabled = page === 0;
  nextPageButton.disabled = page === pageCount - 1;
  pageIndicator.textContent = `第 ${page + 1} / ${pageCount} 頁`;
}

function resetGame() {
  window.clearTimeout(nextDialogTimer);
  nextDialogTimer = null;
  clearHold();
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }

  selections.noun = null;
  selections.verb = null;
  pageByCategory.noun = 0;
  pageByCategory.verb = 0;
  voiceNote.hidden = true;
  statusMessage.textContent = "先選綠色名詞，再選紅色動詞，組成一句話。";
  updateBoard();
}

document.querySelectorAll(".category").forEach((button) => {
  button.addEventListener("pointerenter", () => {
    startCategoryHover(button);
  });
  button.addEventListener("pointerleave", clearCategoryHover);
  button.addEventListener("blur", clearCategoryHover);
  button.addEventListener("focus", () => {
    const categoryName = button.dataset.category;
    if (!selections[categoryName] && !dialog.open) {
      openChoices(categoryName);
    }
  });
  button.addEventListener("click", () => {
    const categoryName = button.dataset.category;
    if (!selections[categoryName] && !dialog.open) {
      openChoices(categoryName);
    }
  });
});

closeDialogButton.addEventListener("click", () => {
  clearHold();
  dialog.close();
  if (!selections.noun && !selections.verb) {
    statusMessage.textContent = "先選綠色名詞，再選紅色動詞，組成一句話。";
  }
  activeCategory = null;
});

dialog.addEventListener("cancel", () => {
  clearHold();
  window.clearTimeout(nextDialogTimer);
  nextDialogTimer = null;
  activeCategory = null;
});

previousPageButton.addEventListener("click", () => {
  if (activeCategory && pageByCategory[activeCategory] > 0) {
    pageByCategory[activeCategory] -= 1;
    renderChoicePage(activeCategory);
  }
});

nextPageButton.addEventListener("click", () => {
  if (
    activeCategory &&
    pageByCategory[activeCategory] < Math.ceil(categories[activeCategory].choices.length / 2) - 1
  ) {
    pageByCategory[activeCategory] += 1;
    renderChoicePage(activeCategory);
  }
});

restartButton.addEventListener("click", resetGame);
updateBoard();
