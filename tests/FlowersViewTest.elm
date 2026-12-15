module FlowersViewTest exposing (suite)

import Expect
import Flowers.Brand as Brand
import Flowers.Button as Button
import Flowers.Choice as Choice
import Flowers.Field as Field
import Flowers.InstallHint as InstallHint
import Flowers.LetterCard as LetterCard
import Flowers.SectionNav as SectionNav
import Flowers.TopBar as TopBar
import Flowers.WaxSeal as WaxSeal
import Html
import Html.Attributes as Attr
import Test exposing (Test, describe, test)
import Test.Html.Query as Query
import Test.Html.Selector as Sel


suite : Test
suite =
    describe "flowers views"
        [ test "brand carries both names" <|
            \_ ->
                Brand.view { onPress = (), mark = Html.text "", kicker = "Ophelia's", title = "Pansies" }
                    |> Query.fromHtml
                    |> Query.has [ Sel.class "brand", Sel.text "Pansies" ]
        , test "theme button names the other ink" <|
            \_ ->
                Button.theme { dark = True, onPress = () }
                    |> Query.fromHtml
                    |> Query.has [ Sel.class "theme-btn", Sel.text "Light" ]
        , test "a choice can be pressed" <|
            \_ ->
                Choice.view { label = "Tomorrow morning", pressed = True, onPress = () }
                    |> Query.fromHtml
                    |> Query.has [ Sel.class "choice", Sel.attribute (Attr.attribute "aria-pressed" "true") ]
        , test "a field keeps the shared class" <|
            \_ ->
                Field.input []
                    |> Query.fromHtml
                    |> Query.has [ Sel.tag "input", Sel.class "field" ]
        , test "an extra field class stays with field" <|
            \_ ->
                Field.area [ Attr.class "letter-body" ]
                    |> Query.fromHtml
                    |> Query.has [ Sel.class "field", Sel.class "letter-body" ]
        , test "an extra button class stays with btn" <|
            \_ ->
                Button.view Button.Plain [ Attr.class "icon-btn" ] []
                    |> Query.fromHtml
                    |> Query.has [ Sel.class "btn", Sel.class "icon-btn" ]
        , test "an extra letter card class stays with letter-card" <|
            \_ ->
                LetterCard.view [ Attr.class "likeness" ] []
                    |> Query.fromHtml
                    |> Query.has [ Sel.class "letter-card", Sel.class "likeness" ]
        , test "the install hint offers a refusal" <|
            \_ ->
                InstallHint.view { message = "Sit on the home screen.", onAdd = (), onDismiss = () }
                    |> Query.fromHtml
                    |> Query.has [ Sel.class "install-hint", Sel.text "No thanks" ]
        , test "a letter card includes wax" <|
            \_ ->
                let
                    card =
                        LetterCard.view [] [ Html.text "Dear me" ]
                            |> Query.fromHtml
                in
                Expect.all
                    [ \query -> Query.has [ Sel.class "letter-card" ] query
                    , \query -> query |> Query.find [ Sel.class "wax-dot" ] |> Query.has [ Sel.tag "span" ]
                    ]
                    card
        , test "a seal names its caption" <|
            \_ ->
                WaxSeal.button [] (Html.text "") "Seal"
                    |> Query.fromHtml
                    |> Query.has [ Sel.class "seal-button", Sel.text "Seal" ]
        , test "the bar can hold a current tab and More" <|
            \_ ->
                let
                    bar =
                        TopBar.view []
                            [ SectionNav.bar [ Attr.attribute "aria-label" "Check-ins" ]
                                [ SectionNav.tab
                                    { label = "Morning Check-In"
                                    , short = Just "Morning"
                                    , current = True
                                    , attrs = [ Attr.attribute "role" "tab", Attr.attribute "aria-selected" "true" ]
                                    }
                                , SectionNav.more
                                    { open = True
                                    , current = False
                                    , toggleId = "more-toggle"
                                    , panelId = "more-panel"
                                    , onToggle = ()
                                    , items = []
                                    }
                                ]
                            ]
                            |> Query.fromHtml
                in
                Expect.all
                    [ \query -> Query.has [ Sel.class "topbar" ] query
                    , \query -> Query.has [ Sel.class "is-current" ] query
                    , \query -> Query.has [ Sel.id "more-panel" ] query
                    ]
                    bar
        ]
