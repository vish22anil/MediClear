export function generateRecommendations(findings, severityLevel) {
  const recommendations = [];

  // Severity-based recommendations
  if (severityLevel === 'urgent') {
    recommendations.push("Get medical help today. Call your doctor or go to the nearest hospital.");
  } else if (severityLevel === 'attention') {
    recommendations.push("Book a visit with your doctor soon and take this report with you.");
    recommendations.push("Ask your doctor if the test should be repeated.");
  }

  // Findings-based recommendations (basic heuristics)
  findings.forEach(finding => {
    const text = (finding.finding || '').toLowerCase();
    
    if (text.includes("sugar") || text.includes("glucose") || text.includes("hba1c")) {
      recommendations.push("Maintain a low glycemic index diet and exercise regularly.");
    }
    
    if (text.includes("cholesterol") || text.includes("lipid") || text.includes("ldl")) {
      recommendations.push("Reduce saturated fat intake and increase cardiovascular activity.");
    }
    
    if (text.includes("blood pressure") || text.includes("bp") || text.includes("hypertension")) {
      recommendations.push("Monitor sodium intake and practice stress management.");
    }
    
    if (text.includes("hemoglobin") || text.includes("iron") || text.includes("anemia")) {
      recommendations.push("Ensure adequate iron and Vitamin C intake in your diet.");
    }
  });

  // Base suggestions if list is still small
  if (recommendations.length < 2 && severityLevel === 'normal') {
    recommendations.push("Maintain a balanced diet and stay hydrated.");
    recommendations.push("Continue routine health checkups annually.");
  }

  // Deduplicate recommendations
  return [...new Set(recommendations)];
}
