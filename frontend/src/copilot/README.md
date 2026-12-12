# Copilot

Chat assistant shown on every signed-in owner page (bottom-right button).

- `nlu.ts` and `public/copilot/checkpoint.json`: the trained language model from the PRAMAAN Copilot project
  (intent classifier, slot tagger and value extractor, trained with NumPy). It runs in the browser and only
  works out what the owner wants. The weights (about 5 MB) load the first time the copilot is opened.
- `assistant.ts`: the conversation. It reads facts from the backend (`/api/copilot/*`, `/api/score`,
  `/api/sharing`) and never invents numbers.
- `CopilotWidget.tsx`: the chat window, review cards and password box.

Changes are applied only by `POST /api/copilot/apply` after the owner presses Save on a review card.
Email, phone and lender sharing also need the account password; five wrong passwords lock changes for
10 minutes. Every change is written to the audit log.

To retrain the model, use the original project (`model.py`) and copy its new `checkpoint.json` here.
