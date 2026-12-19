// section copy, rendered under the title when a tab is chosen
// tabs shown in the top links and the pie; the first is the landing page.
// Parked for now: "Home", "About", "Projects", "Resume"
window.TABS = ["Experience", "Contact"];

window.SECTIONS = {
  Home: `<p class="sub">Computer Science at Carnegie Mellon University</p>`,

  About: `
    <p class="lede">I'm a computer science student at Carnegie Mellon's School of Computer Science.
    I build mobile apps for health, from heart monitoring and drug-interaction alerts to tracking mosquito-borne disease.</p>
    <dl class="facts">
      <dt>Education</dt>
      <dd>Carnegie Mellon University<br><span>B.S. Computer Science · 2026 – 2030</span></dd>
      <dt>Coursework</dt>
      <dd>Mathematical Foundations for CS (15-151)<br>Fundamentals of Programming (15-112)<br>Matrices &amp; Linear Transformations (21-241)</dd>
      <dt>Languages</dt>
      <dd>Java, Python, JavaScript, HTML/CSS, Swift (SwiftUI), Git</dd>
      <dt>Interests</dt>
      <dd>Machine learning, deep learning, PyTorch, mobile and web apps</dd>
      <dt>Recognition</dt>
      <dd>
        CyberPatriot · 1st in Florida, Open Gold League <span>2024–25</span><br>
        Conrad Challenge · Innovator Award, Energy &amp; Environment <span>2024–25</span><br>
        Congressional App Challenge · Top 3, FL-27 <span>2023, 2024</span><br>
        CodeMania! II Hackathon · Sebastian Technology Award <span>2024</span>
      </dd>
    </dl>`,

  Experience: `
    <ol class="entries">
      <li>
        <span class="when">2024</span>
        <div>
          <h3>Lab Intern</h3>
          <p class="org">City of Coral Gables · ArcGIS / Innovation and Technology Lab</p>
          <p>Modeled city ordinances and resolutions as ontologies in Stanford's Protégé (100+ classes, relationships and properties),
          and built semantic search over city resources with vector embeddings.</p>
        </div>
      </li>
      <li>
        <span class="when">2023 – 26</span>
        <div>
          <h3>Lead Volunteer</h3>
          <p class="org">Breakthrough Miami</p>
          <p>Created and taught a bi-weekly Computer Science &amp; Robotics elective with VEX GO kits for 10+ students,
          and led 7th-grade STEM instruction for 50+ students through project-based learning.</p>
        </div>
      </li>
    </ol>`,

  Projects: `
    <ol class="entries">
      <li>
        <span class="when">2025</span>
        <div>
          <h3>CardioSync</h3>
          <p class="org">Founder, App Developer</p>
          <p>iOS app for people with heart conditions. Connects to WHOOP and Kardia over OAuth to bring together resting heart rate,
          HRV, sleep, recovery, strain and ECG rhythm, so users can flag symptoms and share reports with their doctor.</p>
        </div>
      </li>
      <li>
        <span class="when">2024 – 25</span>
        <div>
          <h3>BuzzKill</h3>
          <p class="org">CTO, App Developer · Conrad, Diamond &amp; Congressional App Challenges</p>
          <p>AI-powered mosquito spawn detection and disease tracking with Florida-wide mapping and real-time illness data,
          built with an MIT PhD and the University of Miami's Department of Infectious Diseases.</p>
        </div>
      </li>
      <li>
        <span class="when">2023 – 24</span>
        <div>
          <h3>MedAlert</h3>
          <p class="org">Team Lead · Diamond &amp; Congressional App Challenges</p>
          <p>Led a team of 4 on an app that tracks prescriptions, supplements and herbal remedies and flags dangerous interactions.
          Presented to FL-27 Representative María Elvira Salazar.</p>
        </div>
      </li>
      <li>
        <span class="when">2024</span>
        <div>
          <h3>CareerCompass</h3>
          <p class="org">Project Lead, Developer · CodeMania! II Hackathon winner</p>
          <p>Career exploration site matching students with colleges and career paths using Azure AI and the ChatGPT API,
          with Salesforce data modeled on 8+ user properties.</p>
        </div>
      </li>
    </ol>`,

  Resume: `
    <p class="lede">Everything on one page.</p>
    <p class="links">
      <a class="big" href="resume.pdf" target="_blank" rel="noopener">View resume <span>↗</span></a>
      <a class="big" href="resume.pdf" download="Eitan_Krajewski_Resume.pdf">Download PDF <span>↓</span></a>
    </p>`,

  Contact: `
    <p class="lede">Open to internships, research and interesting projects.</p>
    <p class="links">
      <a class="big" href="mailto:ekrajews@andrew.cmu.edu">ekrajews@andrew.cmu.edu</a>
      <a class="big" href="https://github.com/eitankrajewski" target="_blank" rel="noopener">github.com/eitankrajewski <span>↗</span></a>
    </p>`,
};
