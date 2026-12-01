# 🏥 ArogyaLok AI

> **An Integrated AI-Powered Smart Healthcare Platform**
> *Hackathon Project | 4 Developers | 10 Days | Node.js + MongoDB + Gemini AI*

ArogyaLok AI is a unified smart healthcare platform designed to connect **AI-based symptom analysis, hospital queue management, digital health records, and medication reminders** into one seamless healthcare journey.

Instead of treating these problems as separate systems, ArogyaLok AI creates an integrated flow:

```text
Symptoms
   ↓
🤖 AI Severity Analysis
   ↓
🏥 Hospital Recommendation / Appointment
   ↓
🎫 Digital Queue Token
   ↓
📋 Digital Health Record
   ↓
💊 Medication Schedule
   ↓
⏰ Automated Reminders
```

---

## 🚨 Problem Statement

Healthcare users often face multiple disconnected problems:

* Minor symptoms are ignored until they become serious.
* People rely on unreliable internet searches for medical information.
* Rural users may not have immediate access to healthcare guidance.
* Patients spend hours waiting in hospital OPD queues.
* Paper-based medical records can be lost or damaged.
* Doctors often lack access to a patient's complete medical history.
* Elderly and chronic patients frequently forget medication schedules.
* There is limited visibility into medication adherence.

**ArogyaLok AI brings these use cases together into a single digital healthcare platform.**

---

## 💡 Our Solution

ArogyaLok AI provides four interconnected healthcare modules:

### 🤖 1. AI Symptom Checker

Users enter their symptoms and receive an AI-assisted preliminary assessment.

**Features:**

* Symptom analysis using Gemini AI
* Severity classification
* Possible health-condition suggestions
* Recommended next steps
* Urgent-care warning for high-risk symptoms
* Symptom history

> ⚠️ ArogyaLok AI is intended as a healthcare assistance and triage tool, not as a replacement for professional medical diagnosis.

---

### 💊 2. Smart Medication Reminder

Patients can manage their medications and receive scheduled reminders.

**Features:**

* Add/update/delete medications
* Dosage and frequency management
* Medication schedules
* Automated reminders
* Dose adherence tracking
* Medication history

---

### 🎫 3. Smart Hospital Queue

A digital token system helps patients avoid unnecessary waiting.

**Features:**

* Generate digital queue tokens
* Real-time queue status
* Estimated waiting information
* Doctor's `Call Next Patient` functionality
* Real-time updates using Socket.io
* Remote queue visibility

---

### 📋 4. Digital Health Records

Patients can maintain their healthcare history digitally.

**Features:**

* Patient health records
* Diagnosis history
* Medical reports
* Prescription records
* PDF/image uploads
* Centralized health history

---

# 🏗️ System Architecture

ArogyaLok AI uses a **Modular Monolithic Backend Architecture**.

```text
                    ┌──────────────────────┐
                    │      Frontend        │
                    │   Web / Mobile UI    │
                    └──────────┬───────────┘
                               │
                               ▼
                    ┌──────────────────────┐
                    │    Express Server    │
                    └──────────┬───────────┘
                               │
          ┌────────────────────┼────────────────────┐
          │                    │                    │
          ▼                    ▼                    ▼
   ┌────────────┐       ┌────────────┐       ┌────────────┐
   │  Symptom   │       │ Medication │       │   Queue    │
   │   Module   │       │   Module   │       │   Module   │
   └─────┬──────┘       └─────┬──────┘       └─────┬──────┘
         │                    │                    │
         ▼                    ▼                    ▼
   Gemini AI              Node-Cron            Socket.io
         │                    │                    │
         └────────────────────┼────────────────────┘
                              │
                              ▼
                    ┌──────────────────────┐
                    │    Records Module    │
                    │       EHR + Files    │
                    └──────────┬───────────┘
                               │
                               ▼
                    ┌──────────────────────┐
                    │     MongoDB Atlas     │
                    └──────────────────────┘
```

---

# 📂 Backend Structure

```text
backend/
└── src/
    ├── modules/
    │   ├── auth/
    │   │   ├── auth.controller.js
    │   │   ├── auth.service.js
    │   │   ├── auth.routes.js
    │   │   └── auth.model.js
    │   │
    │   ├── symptom/
    │   │   ├── symptom.controller.js
    │   │   ├── symptom.service.js
    │   │   ├── symptom.routes.js
    │   │   └── symptom.model.js
    │   │
    │   ├── medication/
    │   │   ├── medication.controller.js
    │   │   ├── medication.service.js
    │   │   ├── medication.routes.js
    │   │   └── medication.model.js
    │   │
    │   ├── queue/
    │   │   ├── queue.controller.js
    │   │   ├── queue.service.js
    │   │   ├── queue.routes.js
    │   │   └── queue.model.js
    │   │
    │   └── records/
    │       ├── records.controller.js
    │       ├── records.service.js
    │       ├── records.routes.js
    │       └── records.model.js
    │
    ├── shared/
    │   ├── middleware/
    │   │   ├── auth.middleware.js
    │   │   └── error.middleware.js
    │   │
    │   └── utils/
    │       ├── asyncHandler.js
    │       └── response.js
    │
    ├── config/
    │   ├── database.js
    │   └── gemini.js
    │
    ├── app.js
    └── server.js
```

---

# ⚙️ Tech Stack

| Layer             | Technology    | Purpose                     |
| ----------------- | ------------- | --------------------------- |
| Runtime           | Node.js       | Backend runtime             |
| Framework         | Express.js    | REST APIs                   |
| Database          | MongoDB Atlas | Healthcare data storage     |
| Authentication    | JWT           | Secure authentication       |
| Password Security | bcryptjs      | Password hashing            |
| AI                | Gemini API    | Symptom analysis            |
| Real-time         | Socket.io     | Live queue updates          |
| Scheduling        | Node-cron     | Medication reminders        |
| File Upload       | Multer        | Medical documents           |
| API Format        | REST          | Client-server communication |

---

# 📡 API Endpoints

## 🔐 Authentication

```http
POST /api/auth/register
POST /api/auth/login
```

---

## 🤖 Symptom Analysis

```http
POST /api/symptom/analyze
GET  /api/symptom/history
```

Example request:

```json
{
  "symptoms": [
    "fever",
    "cough",
    "fatigue"
  ],
  "duration": "3 days"
}
```

---

## 💊 Medication

```http
POST   /api/medication
GET    /api/medication
GET    /api/medication/:id
PATCH  /api/medication/:id
DELETE /api/medication/:id
```

---

## 🎫 Hospital Queue

```http
POST  /api/queue/token
GET   /api/queue/status/:id
PATCH /api/queue/next
```

---

## 📋 Health Records

```http
POST   /api/records/upload
GET    /api/records
GET    /api/records/:id
DELETE /api/records/:id
```

---

# 🔄 Integrated User Journey

The major strength of ArogyaLok AI is that the modules are not isolated.

### Step 1 — Symptom Input

A patient enters their symptoms.

### Step 2 — AI Analysis

Gemini analyzes the symptoms and returns structured information such as:

```json
{
  "severity": "moderate",
  "possibleConditions": [
    "Common Cold",
    "Viral Infection"
  ],
  "recommendedAction": "Consult a doctor",
  "urgent": false
}
```

### Step 3 — Hospital Queue

For cases requiring medical consultation, the system can guide the patient toward a hospital appointment or queue token.

### Step 4 — Doctor Consultation

The doctor can access the patient's digital health information.

### Step 5 — Health Record

Diagnosis, prescription, and medical documents are stored digitally.

### Step 6 — Medication Schedule

Prescribed medicines can be added to the patient's medication schedule.

### Step 7 — Automated Reminder

Node-cron runs scheduled jobs and sends medication reminders.

---

# 👥 Team Contributions

| Developer   | Module     | Responsibilities                            |
| ----------- | ---------- | ------------------------------------------- |
| 👨‍💻 Dev 1 | Symptom    | Gemini AI, prompts, severity classification |
| 👨‍💻 Dev 2 | Medication | Medication CRUD, scheduling, adherence      |
| 👨‍💻 Dev 3 | Queue      | Tokens, Socket.io, doctor queue             |
| 👨‍💻 Dev 4 | Records    | EHR, file uploads, diagnosis history        |

Authentication and shared infrastructure are integrated across all modules.

---

# 🔐 Security Considerations

Because the application handles healthcare-related information, security is an important part of the architecture.

* JWT-based authentication
* Password hashing with bcrypt
* Protected API routes
* Role-based access for patients/doctors
* Input validation
* Centralized error handling
* Environment variables for secrets
* Restricted access to medical records
* Secure file-upload validation

---

# 🚀 Getting Started

## 1. Clone the Repository

```bash
git clone https://github.com/YOUR-USERNAME/arogyalok-ai.git

cd arogyalok-ai
```

## 2. Install Dependencies

```bash
cd backend
npm install
```

## 3. Configure Environment Variables

Create a `.env` file:

```env
PORT=5000

MONGODB_URI=your_mongodb_connection_string

JWT_SECRET=your_jwt_secret

GEMINI_API_KEY=your_gemini_api_key
```

## 4. Start Development Server

```bash
npm run dev
```

The API will be available at:

```text
http://localhost:5000
```

---

# 🧪 Testing

Test the APIs using:

* Postman
* Thunder Client
* REST Client
* Frontend application

Example:

```http
POST /api/symptom/analyze
Authorization: Bearer <JWT_TOKEN>
Content-Type: application/json
```

---

# 🌟 Key Highlights

### 🤖 AI-Powered

Uses Gemini AI to provide structured preliminary symptom analysis.

### ⚡ Real-Time

Socket.io provides live hospital queue updates.

### ⏰ Automated

Node-cron handles scheduled medication reminders.

### 📋 Centralized

Digital health records provide a unified view of a patient's medical history.

### 🔗 Integrated

All four modules work together instead of functioning as independent applications.

### 🧩 Modular

The modular monolith allows different developers to work independently while maintaining a single deployable backend.

---

# 🎯 Future Scope

ArogyaLok AI can be extended with:

* 📱 Mobile application
* 🩺 Doctor dashboard
* 📹 Telemedicine
* 🌐 Multilingual / regional-language support
* 🎙️ Voice-based symptom input
* 📊 Patient health analytics
* 🧠 Personalized health insights
* 🏥 Multi-hospital integration
* 💳 Digital healthcare payments
* 🔔 SMS / WhatsApp medication notifications
* 🔒 Advanced healthcare data security and audit logs

---

# 🏆 Hackathon Vision

> **"From symptoms to care — one connected healthcare journey."**

ArogyaLok AI aims to make healthcare **more accessible, organized, proactive, and patient-centric** by combining artificial intelligence with practical healthcare infrastructure.

---

## 📜 Disclaimer

ArogyaLok AI is a hackathon prototype intended for demonstration and educational purposes. AI-generated symptom analysis should **not** be considered a medical diagnosis or a substitute for consultation with a qualified healthcare professional.

---

## ⭐ Support

If you find this project interesting, consider giving the repository a ⭐ and sharing your feedback.

**Built with ❤️ by Team ArogyaLok AI**
