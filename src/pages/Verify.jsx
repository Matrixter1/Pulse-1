import { Link } from "react-router-dom";
import NavBar from "../components/NavBar";
export default function Verify() {
  return (
    <div className="page">
      <NavBar />
      <main className="release-readable">
        <p className="release-eyebrow">Identity verification</p>
        <h1>Trust takes more than a badge.</h1>
        <p>
          Identity verification is being prepared for a reviewed release. New
          verification is currently unavailable.
        </p>
        <p>
          You can still sign in, answer questions and explore overall results.
          You do not need to upload identity documents or your address.
        </p>
        <div className="release-notice">
          <h2>What will a verified comparison mean?</h2>
          <p>
            It will compare all responses with responses from people whose
            identity has been checked. It will not establish whether an opinion
            is factually true.
          </p>
          <p>
            Existing beta verification labels are not proof of a completed
            identity check. Verified comparisons remain unavailable until
            reviewed identities and enough responses are present.
          </p>
        </div>
        <div className="release-actions">
          <Link className="release-primary" to="/feed">
            Explore questions →
          </Link>
          <Link className="release-secondary" to="/profile">
            Your account
          </Link>
        </div>
      </main>
    </div>
  );
}
