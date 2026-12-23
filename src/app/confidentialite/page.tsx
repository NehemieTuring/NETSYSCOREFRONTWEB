export default function PrivacyPage() {
  return (
    <article className="stack">
      <header>
        <p className="kicker">Vos données</p>
        <h1>Confidentialité</h1>
        <p className="lead">Ce qui est séparé, et ce qui n’est pas encore garanti.</p>
      </header>
      <section className="panel">
        <h2>Établissements séparés</h2>
        <p>
          Les établissements sont isolés. Un responsable d’un établissement ne peut pas consulter les
          comptes d’un autre établissement.
        </p>
      </section>
      <section className="panel">
        <h2>Conversations</h2>
        <p>
          Les administrateurs n’ont pas de privilège pour lire le contenu des conversations. Cette
          garantie dépendra de l’activation effective du chiffrement de bout en bout, encore en
          cours.
        </p>
      </section>
      <section className="panel">
        <h2>Journaux</h2>
        <p>
          Les journaux d’audit enregistrent des actions (connexion, création de compte, révocation), jamais
          le contenu d’un signalement.
        </p>
      </section>
    </article>
  );
}
