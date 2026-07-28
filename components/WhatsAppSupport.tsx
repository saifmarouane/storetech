import { FaWhatsapp } from "react-icons/fa";

const WhatsAppSupport = () => {
  return (
    <a
      href="https://wa.me/212669798322?text=Bonjour%20StoreTechno%2C%20j%27ai%20besoin%20d%27aide."
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Communiquer avec le support StoreTechno sur WhatsApp"
      title="Communiquer avec le support"
      className="fixed bottom-6 right-6 z-50 flex h-16 w-16 items-center justify-center rounded-full bg-green-500 text-white shadow-lg transition hover:scale-110 hover:bg-green-600 focus:outline-none focus:ring-4 focus:ring-green-300"
    >
      <FaWhatsapp className="h-9 w-9" aria-hidden="true" />
      <span className="sr-only">Communiquer avec le support WhatsApp</span>
    </a>
  );
};

export default WhatsAppSupport;
