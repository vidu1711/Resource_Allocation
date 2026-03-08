# Project Management System

A professional project management and team collaboration platform built with React, TypeScript, and Supabase.

## Features

- **User Management**: Role-based access control (Admin, Manager, Team Lead, Team Member)
- **Project Management**: Create and manage projects with teams
- **Task Management**: Assign tasks, track progress, and manage approvals
- **Team Collaboration**: Real-time chat, video/audio calls, file sharing
- **AI-Powered Task Allocation**: Intelligent task assignment based on skills and workload
- **Reports & Analytics**: Track project progress and team performance
- **Timeline Management**: Project milestones and deadlines

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite
- **UI Framework**: Tailwind CSS, shadcn/ui components
- **Backend**: Supabase (PostgreSQL, Authentication, Storage, Realtime)
- **State Management**: React Context API, TanStack Query
- **Real-time Features**: Supabase Realtime, WebRTC
- **Forms**: React Hook Form, Zod validation

## Getting Started

### Prerequisites

- Node.js 18+ or Bun
- A Supabase account and project

### Installation

1. Clone the repository:
```bash
git clone <YOUR_GIT_URL>
cd <YOUR_PROJECT_NAME>
```

2. Install dependencies:
```bash
npm install
# or
bun install
```

3. Set up environment variables:
Create a `.env` file with your Supabase credentials:
```
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_anon_key
```

4. Run the development server:
```bash
npm run dev
# or
bun dev
```

5. Open http://localhost:8080 in your browser

## Development

### Using your preferred IDE

You can work locally using your own IDE by cloning this repo and pushing changes.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

### Edit directly in GitHub

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit.

### Using GitHub Codespaces

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit your changes.

## Project Structure

```
src/
├── components/          # React components
│   ├── ui/             # Reusable UI components
│   └── ...             # Feature-specific components
├── contexts/           # React Context providers
├── hooks/              # Custom React hooks
├── integrations/       # Supabase client and types
├── pages/              # Page components
└── lib/                # Utility functions

supabase/
├── functions/          # Edge Functions
└── migrations/         # Database migrations
```

## Deployment

### Deploy to Vercel

1. Push your code to GitHub (or GitLab/Bitbucket).
2. Go to [vercel.com](https://vercel.com) and sign in. Click **Add New** → **Project** and import your repository.
3. Vercel will detect Vite. Keep **Build Command**: `npm run build` and **Output Directory**: `dist`.
4. Add these **Environment Variables** (Settings → Environment Variables):
   - `VITE_SUPABASE_URL` = your Supabase project URL (e.g. `https://xxxx.supabase.co`)
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = your Supabase anon/public key  
   Optionally: `VITE_SUPABASE_PROJECT_ID` if your app uses it.
5. Click **Deploy**. Your app will be live at `https://your-project.vercel.app`.

The `vercel.json` in the repo configures SPA routing so all routes work correctly.

### Other hosts

- **Netlify**: Connect your repository and deploy (build: `npm run build`, publish: `dist`)
- **AWS S3 + CloudFront**: Build and upload the `dist/` folder

## Database Schema

The application uses the following main tables:
- `profiles` - User profile information
- `teams` - Team management
- `team_members` - Team membership
- `projects` - Project data
- `tasks` - Task management
- `task_assignments` - Task assignments to users
- `project_messages` - Chat messages
- `project_calls` - Video/audio call logs
- `skills` - User skills
- `user_skills` - User-skill relationships

## Custom Domain

To connect a custom domain to your deployed project, configure it through your hosting provider's dashboard (Netlify, Vercel, etc.).

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature`
3. Commit your changes: `git commit -am 'Add new feature'`
4. Push to the branch: `git push origin feature/your-feature`
5. Submit a pull request

## License

This project is licensed under the MIT License.

## Support

For support and questions, please contact the development team.
