# PROJET : Agent IA de Knowledge Transfer — Phase 1 (Pipeline d'acquisition)

> Brief autonome destiné à être exécuté par un agent Claude. Il contient le contexte,
> l'architecture validée, la stack et les directives d'exécution étape par étape,
> sans dépendance à une conversation antérieure.

## Contexte
Application desktop (type "Cluely") qui capture le savoir-faire opérationnel d'un
employé sur son poste : capture d'écran en continu + OCR + overlay pour annotations
manuelles. Objectif Phase 1 : construire UNIQUEMENT le pipeline d'acquisition et de
structuration des données (PAS l'exploitation IA finale, qui viendra en Phase 2).

## Contraintes NON négociables
1. CROSS-PLATFORM : doit tourner sur macOS ET Windows.
2. SELF-CONTAINED : l'utilisateur double-clique et lance, RIEN d'autre à installer
   (pas de Python, pas de runtime externe). Tout doit être bundlé dans l'app.
3. Inspiration archi : clones open-source de Cluely (ex. Electron + React + Vite + TS +
   Tailwind + modules natifs). On réutilise ce type de shell et on personnalise
   l'overlay + la logique d'extraction.

## Stack VALIDÉE (100% JS/TS, tout bundlé)
- Shell desktop : Electron
- UI : React + Vite + TypeScript + Tailwind CSS
- Capture écran : Electron `desktopCapturer` (cross-platform ; utilise ScreenCaptureKit
  sous macOS et l'API Windows automatiquement)
- OCR : tesseract.js (WASM, bundlé, zéro dépendance externe) — placé derrière une
  interface `OcrEngine` pour pouvoir brancher un module natif plus tard si besoin de perf
- Frame diffing : hash perceptuel (ex. via un calcul de hash sur image redimensionnée,
  ou la lib `pixelmatch`) pour ne traiter que les écrans qui changent réellement
- Stockage : SQLite via `better-sqlite3` (natif bundlé, pas de serveur) + frames sur disque
- IPC : interne Electron (main ↔ renderer) + worker thread pour l'OCR (ne jamais bloquer l'UI)
- Packaging : electron-builder → .dmg (Mac) + installeur NSIS .exe (Windows), autonomes

## Architecture cible

```
Electron Main process
 ├─ CaptureService    : desktopCapturer, cadence ~1 fps, frame-diff → émet des frames
 ├─ ExtractionWorker  : worker thread, tesseract.js OCR + parsing → produit CaptureEvent
 └─ Store             : better-sqlite3 (métadonnées/OCR) + frames PNG/JPEG sur disque
Renderer process
 └─ Overlay UI (React) : fenêtre flottante transparente always-on-top
                         - champ notes, tags, explication de l'action en cours
                         - indicateur de capture (point rouge), bouton pause
                         - statut du pipeline
```

## Contrat de données pivot (à définir en premier, partagé partout)
```typescript
interface CaptureEvent {
  id: string;
  sessionId: string;
  timestamp: number;          // epoch ms
  screenshotPath: string;     // chemin du fichier frame sur disque
  activeApp?: string;         // nom de l'app au premier plan si dispo
  activeWindowTitle?: string;
  ocrBlocks: OcrBlock[];      // texte extrait
  annotation?: Annotation;    // contexte manuel saisi par l'utilisateur (optionnel)
}
interface OcrBlock { text: string; bbox: [number, number, number, number]; confidence: number; }
interface Annotation { note?: string; tags?: string[]; actionDescription?: string; }
```

Ce schéma est le pivot : il rend la Phase 2 (IA) indépendante du reste.

## Schéma SQLite
- table `session`   : id, started_at, ended_at, os, device_label
- table `frame`     : id, session_id, timestamp, screenshot_path, active_app, active_window_title
- table `ocr_block` : id, frame_id, text, bbox_x, bbox_y, bbox_w, bbox_h, confidence
- table `annotation`: id, frame_id, note, tags(json), action_description, created_at

## Structure de dossiers attendue
```
KnowledgeTransfer/
├─ package.json
├─ electron-builder.yml         # config packaging Mac + Windows
├─ tsconfig.json
├─ vite.config.ts
├─ tailwind.config.js / postcss.config.js
├─ electron/
│  ├─ main.ts                   # entrée main process, création fenêtres
│  ├─ preload.ts                # bridge sécurisé contextIsolation
│  ├─ services/
│  │  ├─ CaptureService.ts      # desktopCapturer + cadence + frame-diff
│  │  ├─ extraction/
│  │  │  ├─ OcrEngine.ts        # interface abstraite
│  │  │  ├─ TesseractEngine.ts  # implémentation tesseract.js
│  │  │  └─ extraction.worker.ts# worker thread OCR
│  │  └─ Store.ts               # better-sqlite3 + écriture frames
│  └─ ipc/channels.ts           # noms des canaux IPC typés
├─ src/                         # renderer (React overlay)
│  ├─ main.tsx
│  ├─ App.tsx
│  ├─ components/
│  │  ├─ Overlay.tsx
│  │  ├─ AnnotationPanel.tsx    # notes / tags / action
│  │  └─ CaptureIndicator.tsx   # point rouge + pause + consentement
│  └─ types.ts                  # CaptureEvent, OcrBlock, Annotation (partagé)
└─ shared/
   └─ types.ts                  # contrat de données partagé main+renderer
```

## Exigences de confidentialité / consentement (DÈS le squelette)
- Indicateur visible quand la capture est active (point rouge dans l'overlay).
- Bouton Pause/Reprendre la capture, accessible en permanence.
- Au premier lancement : écran de consentement explicite avant toute capture.
- (à prévoir) liste d'exclusion d'apps sensibles (gestionnaires de mots de passe, banque).
- Tout reste 100% local (rien envoyé sur le réseau en Phase 1).

## DIRECTIVES D'EXÉCUTION (ordre conseillé)
1. Créer le dossier `~/Desktop/KnowledgeTransfer` (ou autre chemin choisi). NE PAS
   toucher à d'autres projets existants.
2. Init projet Electron + Vite + React + TS. Recommandé : template `electron-vite`
   (`npm create @quick-start/electron`) qui câble déjà main/preload/renderer + build.
   Activer `contextIsolation: true` et un preload sécurisé (pas de nodeIntegration).
3. Ajouter Tailwind (init config + directives dans le CSS).
4. Définir d'ABORD `shared/types.ts` (le contrat CaptureEvent ci-dessus).
5. Implémenter `Store.ts` (better-sqlite3, création des tables, écriture frame+ocr+annotation).
6. Implémenter `CaptureService.ts` : capture via desktopCapturer à ~1 fps, frame-diff
   (skip si image quasi identique à la précédente), sauvegarde fichier + insert `frame`.
7. Implémenter l'OCR : `OcrEngine` (interface) + `TesseractEngine` + `extraction.worker.ts`
   en worker thread ; à chaque frame retenue → OCR → insert `ocr_block` → émettre CaptureEvent.
8. Construire l'Overlay React : fenêtre transparente, frameless, always-on-top
   (`transparent:true, frame:false, alwaysOnTop:true`), draggable ; panneau d'annotation
   (note + tags + description action) qui écrit dans `annotation` lié à la dernière frame.
9. Ajouter l'indicateur de capture + bouton pause + écran de consentement initial.
10. Câbler le packaging electron-builder (targets : dmg pour mac, nsis pour win).
11. Vérifier : `npm run dev` lance l'app + overlay ; les frames + OCR atterrissent en base ;
    une annotation manuelle est bien persistée et liée à une frame.

## À NE PAS faire en Phase 1
- Pas d'appels à un LLM / pas d'exploitation IA des données (c'est la Phase 2).
- Pas de backend serveur ni d'envoi réseau.
- Pas de module natif custom maintenant (tesseract.js suffit ; garder l'interface OcrEngine
  pour brancher du natif plus tard si la perf l'exige).
