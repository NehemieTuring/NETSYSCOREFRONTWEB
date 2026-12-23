import Link from "next/link";

export default function HelpPage() {
  return (
    <article className="stack">
      <header>
        <p className="kicker">Questions fréquentes</p>
        <h1>Aide</h1>
        <p className="lead">Quelques réponses pour commencer sans jargon.</p>
      </header>

      <section className="panel">
        <h2>Comment ouvrir un compte ?</h2>
        <p>
          L’administrateur de l’établissement crée votre compte avec votre nom, votre prénom et votre
          e-mail. Le serveur vous envoie un message avec votre identifiant et un mot de passe
          temporaire. À la première connexion, vous devez le remplacer.
        </p>
        <div className="actions">
          <Link href="/connexion" className="btn btn-primary">
            Se connecter
          </Link>
        </div>
      </section>

      <section className="panel">
        <h2>Que voit-on dans un signalement identifié ?</h2>
        <p>
          Votre nom et votre texte sont visibles par les référents de votre établissement. Le
          responsable d’établissement ne lit pas le contenu du dossier. La messagerie chiffrée n’est
          pas encore activée : le texte est conservé pour le traitement.
        </p>
      </section>

      <section className="panel">
        <h2>Anonyme, ça veut dire quoi ?</h2>
        <p>
          « Anonyme auprès des référents » ne veut pas dire invisible pour tous. Ce mode n’est pas
          encore disponible. Quand il le sera, l’écran expliquera clairement ce qui est partagé.
        </p>
      </section>

      <section className="panel">
        <h2>Et si c’est urgent ?</h2>
        <p>N’attendez pas l’application. Ouvrez la page Urgence ou appelez le 117.</p>
        <div className="actions">
          <Link href="/urgence" className="btn">
            Voir les numéros d’urgence
          </Link>
        </div>
      </section>
    </article>
  );
}
