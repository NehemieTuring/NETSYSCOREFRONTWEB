import { EmergencyReturn } from "@/components/EmergencyReturn";

export default function EmergencyPage() {
  return (
    <article className="stack">
      <EmergencyReturn />
      <header>
        <p className="kicker">À lire en premier</p>
        <h1>Danger immédiat</h1>
        <p className="lead">
          NETSYSCORE n’est pas un service d’urgence. Si vous ou quelqu’un d’autre êtes en danger
          maintenant, contactez les secours au Cameroun. N’attendez pas une réponse dans
          l’application.
        </p>
      </header>

      <section className="emergency-box" aria-labelledby="numeros-urgence">
        <h2 id="numeros-urgence">Numéros utiles au Cameroun</h2>
        <ul className="phone-list">
          <li>
            <a href="tel:117">
              <span>Police secours</span>
              <span>117</span>
            </a>
          </li>
          <li>
            <a href="tel:113">
              <span>Gendarmerie</span>
              <span>113</span>
            </a>
          </li>
          <li>
            <a href="tel:118">
              <span>Sapeurs-pompiers</span>
              <span>118</span>
            </a>
          </li>
          <li>
            <a href="tel:119">
              <span>SAMU</span>
              <span>119</span>
            </a>
          </li>
          <li>
            <a href="tel:116">
              <span>Enfants en détresse</span>
              <span>116</span>
            </a>
          </li>
        </ul>
      </section>

      <p className="muted">
        Depuis un téléphone portable, composez 117, 113, 118 ou 119. Depuis un fixe, les
        correspondants sont 17, 13, 18 et 19. Le 116 est la ligne d’assistance aux enfants en
        détresse. Les coordonnées exactes doivent être configurées et validées par chaque
        établissement avant l’ouverture du service.
      </p>
    </article>
  );
}
