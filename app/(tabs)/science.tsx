import { Ionicons } from "@expo/vector-icons";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type ScienceCard = {
  id: string;
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  summary: string;
  reference: string;
  application: string;
};

const SCIENCE_CARDS: ScienceCard[] = [
  {
    id: "executive-planning",
    title: "Funções Executivas e Planejamento",
    icon: "game-controller",
    summary:
      "Jogos de rota e controle inibitório estimulam planejamento motor e atenção.",
    reference:
      "ANGIUOLI, C. et al. Video Games and Cognitive Training in the Elderly: A Review. Journal of Gerontology and Geriatrics, v. 65, p. 1-10, 2017.",
    application:
      "Treina decisão sob pressão e atenção dividida, com impacto na prevenção de quedas.",
  },
  {
    id: "working-memory",
    title: "Memória de Trabalho e Visuoespacial (Jogo da Memória)",
    icon: "grid",
    summary: "Reter posição de cartas é um domínio sensível ao envelhecimento.",
    reference:
      "KUEIDER, A. M. et al. Computerized Cognitive Training with Older Adults: A Systematic Review. PLoS ONE, v. 7, n. 7, e40588, 2012.",
    application:
      "Estimula o hipocampo e reforça memória espacial para tarefas do dia a dia.",
  },
  {
    id: "verbal-fluency",
    title: "Fluência Verbal e Acesso Lexical (Desembaralhar Palavras)",
    icon: "text",
    summary: "Jogos de palavras fortalecem linguagem e flexibilidade mental.",
    reference:
      "STERN, Y. Cognitive reserve. Neuropsychologia, v. 40, n. 3, p. 448-459, 2002.",
    application:
      "Estimula memória semântica e mantém agilidade para comunicação social.",
  },
  {
    id: "neuroplasticity",
    title: "Neuroplasticidade e Engajamento (Gamificação Geral)",
    icon: "sparkles",
    summary:
      "Novidade e recompensa aumentam motivação e favorecem neuroplasticidade.",
    reference:
      "GREEN, C. S.; BAVELIER, D. Exercising your brain: Training-induced cortical plasticity. Neuron, v. 59, n. 5, p. 692-701, 2008.",
    application:
      "Avatares e conquistas aumentam aderência e tornam a caminhada mais prazerosa.",
  },
  {
    id: "walking-adherence",
    title: "Caminhadas e Aderência",
    icon: "walk",
    summary:
      "Caminhadas regulares melhoram condicionamento e saúde cognitiva no envelhecimento.",
    reference:
      "PATERSON, D. H.; WARBURTON, D. E. Physical activity and functional limitations in older adults. Canadian Journal of Applied Physiology, 2010.",
    application:
      "O ranking e o histórico de créditos incentivam constância semanal de caminhada.",
  },
  {
    id: "context-notifications",
    title: "Notificações Contextuais",
    icon: "notifications",
    summary:
      "Lembretes no momento certo aumentam a chance de executar tarefas de saúde.",
    reference:
      "MIRKOVIC, J. et al. mHealth Intervention Components and Behavior Change in Older Adults: A Systematic Review. JMIR mHealth and uHealth, 2017.",
    application:
      "Alertas de remédio e atividade ajudam a manter rotina, adesão e segurança diária.",
  },
];

export default function ScienceScreen() {
  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={styles.container}>
        <View style={styles.headerRow}>
          <View style={styles.headerTextWrap}>
            <Text style={styles.title}>Base Científica</Text>
          </View>
          <Image
            source={require("../../assets/images/imagevelho.png")}
            style={styles.headerAvatar}
            resizeMode="contain"
          />
        </View>

        <ScrollView
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        >
          {SCIENCE_CARDS.map((card) => (
            <View key={card.id} style={styles.card}>
              <View style={styles.cardTitleRow}>
                <Ionicons name={card.icon} size={22} color="#21b36f" />
                <Text style={styles.cardTitle}>{card.title}</Text>
              </View>

              <Text style={styles.cardSummary}>{card.summary}</Text>
              <Text style={styles.cardSectionLabel}>Referência</Text>
              <Text style={styles.cardDescription}>{card.reference}</Text>
              <Text style={styles.cardSectionLabel}>Aplicação no App</Text>
              <Text style={styles.cardDescription}>{card.application}</Text>
            </View>
          ))}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#eef3ef",
  },
  container: {
    flex: 1,
    paddingHorizontal: 14,
    paddingTop: 10,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  headerTextWrap: {
    flex: 1,
  },
  title: {
    fontSize: 36,
    lineHeight: 40,
    color: "#1f2b38",
    fontWeight: "800",
  },
  subtitle: {
    marginTop: 2,
    fontSize: 18,
    lineHeight: 22,
    color: "#21b36f",
    fontWeight: "700",
  },
  headerAvatar: {
    width: 58,
    height: 58,
  },
  list: {
    paddingTop: 14,
    paddingBottom: 100,
    gap: 12,
  },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#cfe3d6",
    backgroundColor: "#f3f8f5",
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 6,
  },
  cardTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  cardTitle: {
    flex: 1,
    fontSize: 20,
    lineHeight: 24,
    fontWeight: "800",
    color: "#22303d",
  },
  cardSummary: {
    marginTop: 2,
    fontSize: 13,
    lineHeight: 17,
    color: "#425360",
    fontWeight: "600",
  },
  cardSectionLabel: {
    marginTop: 4,
    fontSize: 11,
    lineHeight: 14,
    color: "#21b36f",
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  cardDescription: {
    fontSize: 12,
    lineHeight: 16,
    color: "#5b6a76",
    fontWeight: "500",
  },
});
