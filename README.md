# TRIPLE V:RusT3 - Refactored Edition

> Professional web-based synthesizer workstation with drums, acid, and AI patch generation.

## 🎛️ Overview

TRIPLE V:RusT3 is a browser-based music production environment featuring:

- **POLY SYNTH** - Dual oscillator polyphonic synthesizer with arpeggiator
- **RHYTHM 909** - TR-909 inspired drum machine with professional synthesis
- **ACID 303** - TB-303 style monosynth with sequencer
- **TRANCE GEN** - Generative note sequencer
- **AI PATCH GEN** - Gemini-powered patch generation from text descriptions

## 🚀 Quick Start

### Local Development

```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

The app will be available at `http://localhost:3000`

### Production Build

```bash
npm run build
npm run preview
```

## 📁 Architecture

```
triple-vrust3/
├── components/           # React UI components
│   ├── DrumMachine.tsx   # 909 drum sequencer (REFACTORED)
│   ├── AcidMachine.tsx   # 303 bass synth
│   ├── TranceControl.tsx # Generative sequencer
│   ├── MidiSettings.tsx  # MIDI configuration (REFACTORED)
│   ├── Keyboard.tsx      # Virtual keyboard
│   ├── Knob.tsx          # Rotary control
│   ├── Display.tsx       # Main LCD display
│   └── RackModule.tsx    # Module container
│
├── services/
│   ├── audioEngine.ts    # Web Audio synthesis
│   ├── drumEngine.ts     # Professional drum synthesis (NEW)
│   ├── midiService.ts    # MIDI I/O handling (REFACTORED)
│   └── geminiService.ts  # AI patch generation (SECURED)
│
├── cloudflare-worker/
│   └── worker.ts         # API proxy for secure key handling
│
├── utils/
│   └── randomizer.ts     # Pattern generators
│
├── types.ts              # TypeScript definitions (UPDATED)
├── App.tsx               # Main application
└── index.tsx             # Entry point
```

## 🔐 API Security

**IMPORTANT**: The AI patch generation feature uses the Gemini API, which requires an API key.

### ⚠️ DO NOT expose the API key in the frontend!

The refactored version uses a Cloudflare Worker as a secure proxy:

```
[Frontend] → [Cloudflare Worker] → [Gemini API]
                    ↑
            API Key stored here
            (environment variable)
```

### Setting up the Worker

1. Go to Cloudflare Dashboard → Workers
2. Create a new Worker
3. Copy the code from `cloudflare-worker/worker.ts`
4. Add environment variable: `GEMINI_API_KEY`
5. Deploy the Worker
6. Update `VITE_WORKER_URL` in your `.env.local`

## ☁️ Deploying to Cloudflare

### Option 1: Cloudflare Pages (Recommended)

```bash
# Install Wrangler CLI
npm install -g wrangler

# Login to Cloudflare
wrangler login

# Build the project
npm run build

# Deploy to Pages
wrangler pages deploy dist --project-name=triple-vrust3
```

### Option 2: GitHub Integration

1. Push your code to GitHub
2. Go to Cloudflare Dashboard → Pages
3. Create a new project
4. Connect your GitHub repository
5. Configure build settings:
   - Build command: `npm run build`
   - Build output directory: `dist`
6. Add environment variables in Cloudflare:
   - `VITE_WORKER_URL`: Your Worker URL

### Environment Variables

Create `.env.local` for local development:

```env
# For local development (optional - AI features disabled without this)
VITE_WORKER_URL=https://your-worker.your-subdomain.workers.dev

# For direct Gemini access (NOT RECOMMENDED for production)
# GEMINI_API_KEY=your_key_here
```

## 🎹 MIDI Configuration

### Supported Features

| Feature | IN | OUT |
|---------|:--:|:---:|
| Note On/Off | ✅ | ✅ |
| Control Change (CC) | ✅ | ✅ |
| Program Change | ✅ | ✅ |
| Clock | ✅ | ✅ |
| Start/Stop | ✅ | ✅ |
| Pitch Bend | ✅ | ❌ |

### Per-Module Routing

Each module can be assigned to specific MIDI channels:

- **POLY SYNTH**: Channel 1-16 or ALL
- **ACID 303**: Channel 1-16 or ALL
- **RHYTHM 909**: Channel 10 (GM Drums) recommended
- **TRANCE GEN**: Output only

### CC Learn Mode

1. Open MIDI Settings → MAPPING tab
2. Click "LEARN" next to a parameter
3. Move a knob on your MIDI controller
4. The CC is automatically assigned

## 🥁 Drum Engine (New)

The refactored drum engine features:

### KICK
- 3-layer synthesis (Sub + Body + Click)
- Pitch envelope with tuning control
- **KICK MOD**: Harder techno kicks with faster pitch drop

### SNARE
- 4-layer synthesis (Low Body + High Body + Wires + Transient)
- Adjustable tone and decay

### HI-HAT
- 6 detuned square oscillators for metallic character
- Bandpass filtering for authentic sound

### CLAP
- Multi-burst noise with reverb tail simulation
- Adjustable frequency range

### ProCo RAT Emulation
- Asymmetric soft clipping (authentic RAT character)
- Filter control (200Hz - 20kHz)
- Volume control

## 💰 Costs

### Free (Offline Features)
- All audio synthesis ✅
- MIDI I/O ✅
- Pattern sequencing ✅
- Local preset storage ✅

### Paid (Optional)
- **AI Patch Generation**: Gemini API
  - ~$0.075 / 1M input tokens
  - ~$0.30 / 1M output tokens
  - Estimated: €5-20/month with moderate use

## 🛠️ Development

### Tech Stack

- **React 19** - UI framework
- **TypeScript** - Type safety
- **Vite** - Build tool
- **Tailwind CSS** - Styling
- **Web Audio API** - Sound synthesis
- **Web MIDI API** - MIDI I/O
- **Cloudflare Workers** - Serverless API proxy

### Code Style

```bash
# Type checking
npx tsc --noEmit

# Linting (if ESLint is configured)
npm run lint
```

## 🐛 Known Issues

1. **Safari iOS**: Web MIDI not supported
2. **Firefox**: Web MIDI requires flag (`dom.webmidi.enabled`)
3. **High CPU**: Lower polyphony or disable effects if needed

## 📝 License

MIT License - See LICENSE file

## 🙏 Credits

- Inspired by Access Virus TI2, Roland TR-909, Roland TB-303
- ProCo RAT distortion emulation concept
- Built with ❤️ for the techno community

---

**Note**: This is a refactored version with improved drum synthesis, complete MIDI implementation, and secure API handling.
