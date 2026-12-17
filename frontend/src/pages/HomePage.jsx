import { ArrowRightOutlined, CheckCircleFilled, CompassOutlined, PlayCircleFilled, RiseOutlined, TeamOutlined } from "@ant-design/icons";
import { Link } from "react-router-dom";
import "./HomePage.css";

export default function HomePage() {
	let firstName = "there";
	try { firstName = JSON.parse(localStorage.getItem("currentUser") || "{}").name?.split(" ")[0] || "there"; } catch { }

	return <div className="home-page">
		<main>
			<section className="home-hero">
				<div className="home-hero-inner">
					<div className="home-hero-copy">
						<div className="home-eyebrow"><CompassOutlined /> BUSINESS PARTNERSHIP, REIMAGINED</div>
						<h1>Find the person who makes your <span>next move</span> possible.</h1>
						<p>Welcome back, {firstName}. BizMatch connects ambitious founders, operators, and specialists around shared goals and complementary strengths.</p>
						<div className="home-hero-actions">
							<Link className="home-primary-button" to="/find-partners">Show matches <ArrowRightOutlined /></Link>
							<Link className="home-secondary-link" to="/how-matching-works"><PlayCircleFilled /> See how it works</Link>
						</div>
					</div>
					<div className="home-hero-art" aria-label="A network of compatible business partners">
						<div className="hero-art-orbit orbit-one"></div><div className="hero-art-orbit orbit-two"></div>
						<div className="hero-art-center"><TeamOutlined /><strong>Better together</strong><span>Find your signal in the noise</span></div>
						<div className="hero-art-card card-top"><b>Purpose</b><span>Aligned goals</span><RiseOutlined /></div>
						<div className="hero-art-card card-right"><b>Skills</b><span>Complementary</span><CheckCircleFilled /></div>
						<div className="hero-art-card card-bottom"><b>Momentum</b><span>Ready to build</span><ArrowRightOutlined /></div>
					</div>
				</div>
			</section>

			<section className="home-section home-process" id="how-it-works">
				<div className="section-intro"><span className="home-eyebrow">A CLEARER WAY FORWARD</span><h2>Good partnerships are designed, not left to chance.</h2><p>Skip the awkward cold start. We help you move from a shared ambition to a useful first conversation.</p></div>
				<div className="process-list">
					<div className="process-item"><span>01</span><div><h3>Tell us where you are going</h3><p>Share your goals, experience, and the kind of collaborator who would add real value.</p></div></div>
					<div className="process-item"><span>02</span><div><h3>See meaningful matches</h3><p>Explore people selected for complementary skills, values, and working styles.</p></div></div>
					<div className="process-item"><span>03</span><div><h3>Start with a better question</h3><p>Send a thoughtful introduction and turn potential into a focused conversation.</p></div></div>
				</div>
			</section>

			<section className="home-community">
				<div className="home-community-copy"><span className="home-eyebrow">A MORE USEFUL INTRODUCTION</span><h2>Show more than a job title.</h2><p>Share your field, experience, goals, and availability so potential partners can understand what working together could look like.</p><Link to="/profile">Build your profile <ArrowRightOutlined /></Link></div>
				<div className="home-community-signals" aria-label="Profile details used to discover partners">
					<div><strong>01</strong><span>Professional field</span></div>
					<div><strong>02</strong><span>Experience</span></div>
					<div><strong>03</strong><span>Goals and availability</span></div>
				</div>
			</section>

			<section className="home-final-cta"><div><span className="home-eyebrow">YOUR NEXT CHAPTER</span><h2>There is more to build with the right person.</h2></div><Link className="home-primary-button" to="/find-partners">Show matches <ArrowRightOutlined /></Link></section>
		</main>
	</div>;
}