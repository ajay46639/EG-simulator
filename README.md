# EG SIMULATOR v4.0 — Complete N.D. Bhatt Engineering Drawing Simulator

EG SIMULATOR **v4.0** is an interactive 3D and 2D Engineering Graphics simulator and drawing generator based on the N.D. Bhatt (*Elementary Engineering Drawing*, BIS SP:46) syllabus.

---

## 🔒 Protected Access Gate & Security

EG SIMULATOR is secured with an access gate that requires users to provide their credentials and a unique administrator-issued special access key before gaining access to the simulator.

### Features
1. **User Verification**: Users must enter **Full Name**, **Email Address**, and the **Special Access Key**.
2. **Centralized Access Verification**:
   - On app load, the app checks `GET {baseUrl}/api/check-access?app=eg-simulator` with `cache: 'no-store'`.
   - If the response returns `{ isLocked: false }`, the PIN screen is bypassed completely.
   - If `{ isLocked: true }` (or the request fails — fail closed), the access gate is shown and entered keys are verified via `POST {baseUrl}/api/verify-pin` with `{ "appId": "eg-simulator", "pin": "<user_input>" }`.
   - Access is unlocked only when the API responds with `{ valid: true }`.
3. **Formspree Notification on Every Attempt (Authorized & Unauthorized)**:
   - Form notifications are sent to Formspree endpoint:
     `https://formspree.io/f/maeopqqb`
   - Even if an incorrect access key is entered, a notification is sent to Formspree logging the attempt with `status: ACCESS_DENIED_WRONG_KEY` and the attempted key, while preventing access to the project.
   - When the correct key is entered, a notification is sent with `status: ACCESS_GRANTED`, and the user is granted access to the simulator.
   - Payload records:
     - `name`: User full name
     - `email`: User email
     - `accessKey`: Key entered
     - `status`: `ACCESS_GRANTED` or `ACCESS_DENIED_WRONG_KEY`
     - `loginTime`: Local timestamp
     - `timestamp`: ISO timestamp
     - `userAgent`: Browser & OS details
4. **Session Management**:
   - Authenticated user metadata (name, email, login time) is stored in local storage without storing the PIN.
   - Because verification is centralized, changing the PIN or lock status in the Master Admin Panel takes effect immediately without redeploying.
   - A **User Badge & Logout** button in the Top Toolbar allows users to exit and re-lock the simulator at any time.

---

## 🔑 Access Control Configuration

Manage lock status and the active PIN directly in the Master Admin Panel at `https://project-admin-ashen.vercel.app`.

Set your app ID in `src/config/authConfig.ts` (`APP_ID`) and optionally override the base URL using one of:
- `NEXT_PUBLIC_ACCESS_CONTROL_URL`
- `VITE_ACCESS_CONTROL_URL`
- `ACCESS_CONTROL_URL`

If unset, it falls back to `https://project-admin-ashen.vercel.app`.

---

## 🏛️ Project Architecture Overview

```
EngiView3D/
├── api/                       # Vercel Serverless Functions
│   └── verify-access.ts       # Secure server-side access key verification endpoint
├── public/                    # Static assets & icons
├── src/
│   ├── animations/            # Step-by-step drawing generation animations
│   │   └── stepEngine.ts      # Multi-stage projection animation engine
│   ├── components/            # UI components
│   │   ├── AccessGate.tsx     # 🔒 Protected Login & Key Verification Gate
│   │   ├── TopToolbar.tsx     # Navigation, view modes, export, user profile & logout
│   │   ├── LeftSidebar.tsx    # Scene tree & object list
│   │   ├── RightSidebar.tsx   # Parameter inputs & constraint solver inspector
│   │   └── AnimationBar.tsx   # Step playback controls
│   ├── config/                # App configuration
│   │   └── authConfig.ts      # Special key configuration & Formspree endpoint
│   ├── core/                  # Core engineering geometry & projections
│   │   ├── intersection/      # Solid-solid intersection curve engine
│   │   └── pictorial/         # Isometric, oblique, and perspective projectors
│   ├── engineering/           # Engineering math, curves, scales, and syllabus presets
│   │   ├── curvesAndScales.ts # Conics, cycloids, involutes, spirals, plain/diagonal scales
│   │   ├── presets.ts         # Standard N.D. Bhatt textbook problems & sample models
│   │   └── units.ts           # Quadrant detection, angles, scale ratios
│   ├── geometry/              # 3D Mesh and vector operations
│   │   ├── builders.ts        # Mesh generators for points, lines, planes, and solids
│   │   └── math.ts            # Matrix transformations & vector geometry
│   ├── projections/           # 2D Orthographic projections & Drawing sheets
│   │   ├── multiStageSheet.ts # Multi-stage engineering drawing sheet generation
│   │   └── projector.ts       # First-angle and third-angle orthographic projection
│   ├── services/              # External services
│   │   └── authService.ts     # Key verification, Formspree webhook integration & session store
│   ├── solver/                # Constraint solver
│   │   └── constraintSolver.ts# N.D. Bhatt rule solver for under/over-determined inputs
│   ├── state/                 # State management (Zustand)
│   │   ├── useAuthStore.ts    # 🔒 Authentication store (login, logout, session state)
│   │   └── useProjectStore.ts # CAD project state (objects, cameras, views, history)
│   ├── types/                 # TypeScript type definitions
│   │   └── engineering.ts     # Data structures for objects, planes, meshes, and settings
│   ├── views/                 # Viewport renderers
│   │   ├── ThreeViewport.tsx  # Interactive 3D WebGL viewport (Three.js / React Three Fiber)
│   │   ├── OrthographicView.tsx # SVG orthographic projections (Front, Top, Side, Auxiliary)
│   │   ├── DrawingSheetView.tsx # Printable drawing sheet with title block & projection symbols
│   │   ├── PictorialIntersectionView.tsx # Isometric, Oblique, Perspective & Intersections
│   │   └── CurvesScalesView.tsx # Engineering curves & scales lab
│   ├── App.tsx                # Main App entry (auth gate switch & workspace orchestrator)
│   └── main.tsx               # React DOM bootstrap
├── tests/                     # Automated Vitest test suites
│   ├── auth.test.ts           # Authentication & key validation unit tests
│   ├── engineering.test.ts    # Engineering drawing solver & mesh tests
│   └── phase0_bug_repro.test.ts # Regression test suite
├── vercel.json                # Vercel deployment configuration
└── vite.config.ts             # Vite configuration with local dev API middleware
```

---

## 🚀 Quick Start & Development

```bash
# Navigate to the project directory
cd EngiView3D

# Install dependencies
npm install

# Start development server
npm run dev
```

Open `http://localhost:5173` in your browser. Access is controlled centrally by the Master Admin Panel.

---

## 🧪 Testing & Verification

```bash
npm run test     # Run all Vitest suites
npm run build    # Typecheck & build production bundle
```

---

## ☁️ Deploying to Vercel

1. Push this repository to GitHub / GitLab.
2. In Vercel, click **Add New Project** and import the repository.
3. Configure settings:
   - **Framework Preset**: `Vite`
   - **Root Directory**: Select `EngiView3D` (or leave default `./` as root `package.json` and `vercel.json` are already set up)
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. In **Environment Variables**, optionally add:
   - `VITE_ACCESS_CONTROL_URL` = `https://project-admin-ashen.vercel.app` (defaults to this URL if unset)
5. Click **Deploy**. Your secure EG SIMULATOR is live!
