import Link from "next/link";

export default function HomePage() {
  return (
    <div className="stack">
      <section className="hero">
        <p className="kicker">Service d’établissement</p>
        <h1>Demander de l’aide, simplement</h1>
        <p className="lead">
          NETSYSCORE permet de contacter les référents de votre établissement en cas de harcèlement,
          de violence, d’intimidation ou de discrimination.
        </p>
        <div className="actions">
          <Link href="/connexion" className="btn btn-primary">
            Se connecter
          </Link>
          <Link href="/urgence" className="btn">
            Danger immédiat
          </Link>
        </div>
      </section>

      <section className="panel">
        <h2>Comment ça marche</h2>
        <ol className="steps">
          <li>
            <div>
              <strong>Votre établissement crée votre compte</strong>
              <p className="muted">
                Vous recevez un e-mail avec votre identifiant, qui est votre adresse, et un mot de
                passe temporaire.
              </p>
            </div>
          </li>
          <li>
            <div>
              <strong>Vous vous connectez</strong>
              <p className="muted">À la première connexion, vous choisissez votre propre mot de passe.</p>
            </div>
          </li>
          <li>
            <div>
              <strong>Vous contactez les référents</strong>
              <p className="muted">
                Vous pouvez envoyer un signalement en indiquant votre nom, ou anonymement. Ils
                le reçoivent et le traitent. Vous pouvez ensuite échanger des messages privés.
              </p>
            </div>
          </li>
        </ol>
      </section>

      <section className="grid-2">
        <article className="panel">
          <h2>Ce que vous pouvez attendre</h2>
          <ul>
            <li>Un espace réservé à votre établissement.</li>
            <li>Chaque personne ne voit que ce qui la concerne.</li>
            <li>Une page d’urgence accessible depuis n’importe quelle vue.</li>
          </ul>
        </article>
        <article className="panel">
          <h2>Limites actuelles</h2>
          <ul>
            <li>
              Un élève peut signaler en indiquant son nom, ou anonymement.
            </li>
            <li>Un appareil déjà ouvert par quelqu’un d’autre reste un risque.</li>
          </ul>
        </article>
      </section>
    </div>
  );
}
