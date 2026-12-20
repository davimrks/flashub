export function ImportSteps({step}:{step:number}) {
	return <ol className="import-steps" aria-label="Etapas da importação">
		{['Arquivo','Validação','Resultado'].map((label,i)=><li key={label} aria-current={step===i?'step':undefined}>
			<span>{step>i?'✓':i+1}</span>{label}
		</li>)}
	</ol>;
}
