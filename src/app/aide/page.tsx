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
          e-mail. Vous recevez un message avec votre identifiant et un mot de passe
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
          responsable d’établissement ne lit pas le contenu du dossier. Vous pouvez ensuite
          échanger des messages privés avec les référents.
        </p>
      </section>

      <section className="panel">
        <h2>Anonyme, ça veut dire quoi ?</h2>
        <p>
          Depuis votre espace, vous pouvez envoyer un signalement anonymement. Les
          référents reçoivent le texte, sans votre nom, votre e-mail ni votre identifiant.
          Il faut au moins 3 élèves inscrits. Conservez ce navigateur pour retrouver vos
          signalements.
        </p>
      </section>

      <section className="panel">
        <h2>Les photos gardent-elles le lieu de la prise de vue ?</h2>
        <p>
          Non. Avant l’envoi, l’application retire le lieu et les autres informations cachées
          des photos. Le fichier est ensuite protégé sur votre appareil.
        </p>
      </section>

      <section className="panel">
        <h2>Comment supprimer un signalement ?</h2>
        <p>
          Ouvrez le dossier dans votre espace, puis choisissez « Supprimer ce signalement ».
          Vous pouvez aussi supprimer tous vos signalements d’un coup. Le texte, les fichiers
          et les messages de ces dossiers sont alors effacés.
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
