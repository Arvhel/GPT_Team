# HOPE, Inc. — Enterprise Resource Planning System

**An Integrated Management System for Modern Business Operations**

HOPE, Inc. is a web-based Enterprise Resource Planning (ERP) system designed to bring essential business operations into one centralized platform. It aims to simplify management processes, organize business information, and provide a more efficient way to manage company operations.

---

## Project Overview

The HOPE, Inc. ERP System brings together four major business management modules in one application:

- **Product Management** — Manage product-related information and inventory.
- **Human Resource Management** — Organize employee-related information.
- **Customer Management** — Manage and organize customer records.
- **Sales Management** — Support sales operations and transaction management.

The system uses a centralized database and authentication to support organized and secure access to the application.

## Key Features

- User authentication and account registration
- Login and logout functionality
- Password reset functionality
- Session management
- Role-based access checks
- Centralized business management modules
- Database security through Row Level Security (RLS)

## System Modules

### 1. Product Management
A module dedicated to managing product information and related inventory data.

### 2. Human Resource Management
A module for organizing and managing employee information.

### 3. Customer Management
A module for maintaining and organizing customer records.

### 4. Sales Management
A module for supporting sales-related operations and transaction records.

## Technologies Used

| Technology | Purpose |
|---|---|
| Next.js | Application framework |
| React | User interface |
| TypeScript | Application development |
| Tailwind CSS | Interface styling |
| Supabase | Authentication and database |
| PostgreSQL | Relational database |
| GitHub | Version control and collaboration |

## Application Architecture

The application is built using the Next.js App Router. Its modules share responsive navigation and Supabase authentication, with server-side role checks and database Row Level Security policies.

## Installation and Setup

Follow the instructions below to set up and run the HOPE, Inc. ERP System on your local machine.

### Prerequisites

Before installing the application, make sure the following are available:

Node.js and npm
Git
A Supabase account and project
A code editor (e.g., Visual Studio Code)
### 1. Clone the Repository

Open a terminal and clone the project:

```bash
git clone https://github.com/Arvhel/GPT_Team.git
```

### 2. Navigate to the Project Directory
```bash
cd GPT_Team
```

### 3. Install Project Dependencies

Install the required packages:

```bash
npm install
```

### 4. Configure Environment Variables

Create a local environment configuration file by copying the example file:

```bash
cp .env.example .env.local
```

Open .env.local and provide your Supabase credentials:

env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key


To obtain these credentials:

Log in to your Supabase account.
Open your Supabase project.
Navigate to Project Settings → API.
Copy your Project URL and the appropriate API key.
Replace the placeholder values in .env.local.

Note: Never commit your .env.local file or expose secret service-role keys in client-side code.

### 5. Set Up the Supabase Database

Follow the instructions in the Database Setup section below to apply the required SQL schemas and migrations and configure the database security policies.

### 6. Start the Development Server

Run the following command:

```bash
npm run dev
```

### 7. Access the Application

Once the development server starts successfully, open the local URL displayed in your terminal.

By default:

text
http://localhost:3000


The HOPE, Inc. ERP System should now be running locally.

## Database Setup

Apply the existing base module schemas in their dependency order, followed by the available migrations:

- `supabase/migration/customer_management.sql`
- `supabase/migration/hrm_employee_directory.sql`
- `supabase/migration/sales_management.sql`
- `supabase/migration/product_management_integration.sql`

Make sure the required Supabase tables and Row Level Security policies are configured.

## Validation

Run the following commands to check the project:

```bash
npm run typecheck
npm run build
```

## Development and Collaboration

This project is developed collaboratively using GitHub.

The team follows a structured workflow involving:
- Sprint planning and task assignment
- Feature branches for development
- Pull Requests for code review
- Testing and validation
- Integration into the main branch

## Project Repository

[HOPE, Inc. — GitHub Repository](https://github.com/Arvhel/GPT_Team)

---

*HOPE, Inc. — Bringing business operations together in one platform.*

---


## Credits 

Development Team

The HOPE, Inc. Enterprise Resource Planning (ERP) System was developed through the collaborative efforts of the following team members:

Team Member	
- [Rolle, Arvhel P.]	Scrum Master
- [Plasencia, Christian Jude A.]  Developer
- [Martin, Jericho M.]	UI/UX Designer
- [Jumawan, Justine Kurt S.]	Database Administrator
- [Tofanelli, John Anthony L.]	Tester


## Acknowledgments

We would like to express our sincere gratitude to our instructor and adviser for their guidance, valuable feedback, and support throughout the development of this project.

We also acknowledge the developers and communities behind the technologies and tools used in this project, including Next.js, React, TypeScript, Tailwind CSS, Supabase, PostgreSQL, and GitHub.

Developed with dedication, collaboration, and teamwork by the HOPE, Inc. Development Team.
