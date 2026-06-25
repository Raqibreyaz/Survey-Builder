import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'
import { useAuth } from '../lib/auth'

export const Route = createFileRoute('/')({
  component: LandingPage,
})

function LandingPage() {
  const { user, isLoading } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (!isLoading && user) {
      navigate({ to: '/dashboard' })
    }
  }, [user, isLoading, navigate])

  if (isLoading) {
    return (
      <div className="landing">
        <div className="spinner spinner-lg" />
      </div>
    )
  }

  if (user) return null

  return (
    <main className="landing">
      <div className="landing-hero">
        <div className="landing-badge">✨ Free during beta</div>
        <h1 className="landing-title">
          Build <span className="landing-gradient">branded surveys</span> in minutes
        </h1>
        <p className="landing-desc">
          Create beautiful, fully branded surveys and forms. Share with a link, collect responses,
          and analyze results — all without writing a single line of code.
        </p>
        <div className="landing-actions">
          <Link id="get-started-btn" to="/auth/login" className="btn btn-primary btn-lg">
            Get Started Free
          </Link>
          <Link
            id="demo-survey-btn"
            to="/s/$surveySlug"
            params={{ surveySlug: 'survey_demo' }}
            className="btn btn-secondary btn-lg"
          >
            See a Demo Survey
          </Link>
        </div>
      </div>
    </main>
  )
}
